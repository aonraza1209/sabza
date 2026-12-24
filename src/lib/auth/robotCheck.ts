// Cloudflare Turnstile. Supabase asks for its token on sign-up, login and every email it sends.
import { env } from '@/lib/env';

const SCRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
const PATIENCE_MS = 15_000;

interface Turnstile {
  render: (box: HTMLElement, options: Record<string, unknown>) => string | undefined;
  reset: (id: string) => void;
  remove: (id: string) => void;
}

let loading: Promise<Turnstile> | null = null;
function load(): Promise<Turnstile> {
  loading ??= new Promise<Turnstile>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SCRIPT;
    script.onload = () => {
      const { turnstile } = window as { turnstile?: Turnstile };
      if (turnstile) resolve(turnstile);
      else reject(new Error('no turnstile'));
    };
    script.onerror = () => {
      loading = null; // so the next try loads it again
      script.remove();
      reject(new Error('turnstile did not load'));
    };
    document.head.append(script);
  });
  return loading;
}

/** One check on one screen. Most people never see it; some are asked to tick a box. */
export class RobotCheck {
  /** True while a box is waiting to be ticked. */
  asking = false;
  private api: Turnstile | null = null;
  private id: string | undefined;
  private ready: string | undefined;
  private waiting: ((token?: string) => void)[] = [];
  private starting = false;
  private stopped = false;

  constructor(
    private readonly box: HTMLElement,
    private readonly theme: 'light' | 'dark',
    private readonly onAsking: (asking: boolean) => void,
  ) {}

  async start(): Promise<void> {
    if (this.starting || this.id) return;
    this.starting = true;
    try {
      this.api = await load();
      if (this.stopped) return;
      this.id = this.api.render(this.box, {
        sitekey: env.EXPO_PUBLIC_TURNSTILE_SITE_KEY,
        theme: this.theme,
        size: 'flexible',
        appearance: 'interaction-only',
        'response-field': false,
        callback: (token: string) => this.settle(token),
        'expired-callback': () => (this.ready = undefined),
        'error-callback': () => {
          this.settle(undefined);
          return true; // handled: it tries again by itself
        },
        'before-interactive-callback': () => this.ask(true),
        'after-interactive-callback': () => this.ask(false),
      });
    } catch {
      this.settle(undefined);
    } finally {
      this.starting = false;
    }
  }

  /**
   * A token, which works once. Nothing when the check can't run, for example without a connection
   * or with a strict blocker: Supabase then decides, and its answer says what to do.
   */
  token(): Promise<string | undefined> {
    if (this.ready) return Promise.resolve(this.ready);
    if (this.asking) return Promise.resolve(undefined);
    return new Promise((resolve) => {
      const late = setTimeout(() => resolve(undefined), PATIENCE_MS);
      this.waiting.push((token) => {
        clearTimeout(late);
        resolve(token);
      });
      void this.start();
    });
  }

  /** After a token was sent: get the next one. */
  renew() {
    this.ready = undefined;
    if (this.id && !this.stopped) this.api?.reset(this.id);
  }

  stop() {
    this.stopped = true;
    this.settle(undefined);
    if (this.id) this.api?.remove(this.id);
  }

  private ask(asking: boolean) {
    this.asking = asking;
    this.onAsking(asking);
    // Someone who already pressed the button has to tick the box first.
    if (asking) this.settle(undefined);
  }
  private settle(token: string | undefined) {
    this.ready = token;
    for (const done of this.waiting.splice(0)) done(token);
  }
}
