// Stand-ins for Supabase, the robot check and the leaked-password list, so these tests run anywhere. e2e-real/ checks the real Supabase.
import { createHash } from 'node:crypto';
import type { Page, Route } from '@playwright/test';

const HOST = 'https://placeholder.supabase.co';
/** Cloudflare's script: tokens that work once, and a button when it asks for proof. */
const robotScript = (ask: boolean) => `(() => {
  let count = 0;
  const widgets = {};
  const pass = (w) => setTimeout(() => w.options.callback('human-' + crypto.randomUUID()), 20);
  const run = (w) => {
    if (!${ask}) return pass(w);
    w.options['before-interactive-callback']();
    const button = document.createElement('button');
    button.textContent = 'I am human';
    button.onclick = () => { button.remove(); w.options['after-interactive-callback'](); pass(w); };
    w.box.replaceChildren(button);
  };
  window.turnstile = {
    render(box, options) { const id = 'w' + ++count; run((widgets[id] = { box, options })); return id; },
    reset(id) { run(widgets[id]); },
    remove(id) { widgets[id].box.replaceChildren(); },
  };
})()`;
const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');

export class FakeSupabase {
  users = new Map<string, { password: string; confirmed: boolean }>();
  households = new Map<string, { id: string; name: string; timeZone?: string }>();
  /** Who shares a household. Anyone in one without a list here is its only owner. */
  members = new Map<string, { id: string; email: string; role: string }[]>();
  emails: { to: string; kind: 'signup' | 'recovery' }[] = [];
  /** Where the newest email's link leads. */
  leadsTo = '';
  /** Invitations by token. One that has ended isn't here. */
  invitations = new Map<string, { id: string; name: string; orgId: string }>();
  offline = false;
  /** How the robot check behaves. Supabase refuses anything without a fresh token from it. */
  robots: 'pass' | 'ask' | 'blocked' = 'pass';
  private readonly usedTokens = new Set<string>();
  /** Passwords found in data leaks, and what the app sent to find out. */
  leaked = new Set<string>();
  leakChecks: string[] = [];
  /** Tables whose changes are refused. */
  refuses = new Set<string>();
  /** How long a login lasts. It can't be renewed here, so a test that moves the clock needs longer. */
  loginSeconds = 3600;
  tables: Record<string, Map<string, Record<string, unknown>>> = {};
  photos = new Map<string, Buffer>();
  /** What was sent to the ask-plant function, and what it replies: an answer or a problem. */
  asked: any[] = [];
  reply: { answer: unknown } | { error: string } = { error: 'not_open' };

  /** What was sent to the new-plant function, and its replies in order: a result or a problem. */
  drafted: any[] = [];
  drafts: ({ result: unknown } | { error: string })[] = [];

  constructor(private readonly page: Page) {}

  async start() {
    await this.page.route(`${HOST}/**`, (route) => this.answer(route));
    await this.page.route('https://challenges.cloudflare.com/**', (route) =>
      this.offline || this.robots === 'blocked'
        ? route.abort()
        : route.fulfill({
            contentType: 'text/javascript',
            body: robotScript(this.robots === 'ask'),
          }),
    );
    await this.page.route('https://api.pwnedpasswords.com/range/*', (route) => {
      const prefix = route.request().url().split('/').pop()!;
      this.leakChecks.push(prefix);
      const hashes = [...this.leaked].map((p) => createHash('sha1').update(p).digest('hex').toUpperCase()); // prettier-ignore
      const found = hashes.filter((h) => h.startsWith(prefix)).map((h) => `${h.slice(5)}:42`);
      return route.fulfill({
        headers: { 'access-control-allow-origin': '*' },
        body: ['0'.repeat(35) + ':7', ...found].join('\r\n'),
      });
    });
    return this;
  }
  /** The address a link in an email opens. */
  link(email: string, type: 'signup' | 'recovery') {
    const s = this.session(email);
    return `#access_token=${s.access_token}&expires_in=3600&expires_at=${s.expires_at}&refresh_token=r&token_type=bearer&type=${type}`;
  }
  private user(email: string) {
    return { id: `id-${email}`, aud: 'authenticated', role: 'authenticated', email };
  }
  private session(email: string) {
    const expires_at = Math.floor(Date.now() / 1000) + this.loginSeconds;
    const claims = { sub: `id-${email}`, email, role: 'authenticated', exp: expires_at };
    const access_token = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64(claims)}.c2ln`;
    return { access_token, token_type: 'bearer', expires_in: this.loginSeconds, expires_at, refresh_token: 'r', user: this.user(email) }; // prettier-ignore
  }
  private whoami(route: Route) {
    const token = route.request().headers()['authorization']?.split('.')[1] ?? '';
    return JSON.parse(Buffer.from(token, 'base64url').toString() || '{}').email as string;
  }
  /** The members of this person's household. */
  private membersOf(email: string) {
    const home = this.households.get(email);
    if (!home) return [];
    if (!this.members.has(home.id))
      this.members.set(home.id, [{ id: 'm-1', email, role: 'owner' }]);
    return this.members.get(home.id)!;
  }
  /** One table's API. Access rules are tested in supabase/tests, not here. */
  private rows(table: string, method: string, body: any, url: URL) {
    const rows = (this.tables[table] ??= new Map());
    const now = new Date().toISOString();
    if (method === 'GET') return [...rows.values()];
    const id = method === 'PATCH' ? url.searchParams.get('id')!.replace('eq.', '') : body.id;
    const row = { deleted_at: null, created_at: now, ...rows.get(id), ...body, updated_at: now };
    rows.set(id, row);
    return [row];
  }
  private storage(route: Route, path: string, headers: Record<string, string>) {
    const name = path.split('/plant-photos/')[1]!;
    const request = route.request();
    if (request.method() === 'GET') {
      const body = this.photos.get(name);
      return body
        ? route.fulfill({ headers, contentType: 'image/jpeg', body })
        : route.fulfill({ status: 400, headers, json: { statusCode: '404', error: 'not_found' } });
    }
    const sent = request.postDataBuffer()!;
    // The picture inside the multipart form, from the JPEG start mark to its end mark.
    const start = sent.indexOf(Buffer.from([0xff, 0xd8, 0xff]));
    this.photos.set(name, sent.subarray(start, sent.lastIndexOf(Buffer.from([0xff, 0xd9])) + 2));
    return route.fulfill({ headers, json: { Id: '1', Key: `plant-photos/${name}` } });
  }
  private async answer(route: Route) {
    if (this.offline) return route.abort('internetdisconnected');
    const request = route.request();
    const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*' }; // prettier-ignore
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 200, headers });
    const send = (json: unknown, status = 200) => route.fulfill({ status, headers, json });
    const fail = (status: number, code: string) => send({ code: status, error_code: code, msg: code, message: code }, status); // prettier-ignore
    const url = new URL(request.url());
    const path = url.pathname;
    if (path.startsWith('/storage/v1/')) return this.storage(route, path, headers);
    const body = request.postDataJSON?.() ?? {};
    if (path === '/functions/v1/ask-plant') {
      this.asked.push(body);
      if ('error' in this.reply) return send(this.reply, 429);
      const { id, plantId, question, photoPath } = body;
      this.rows('plant_questions', 'POST', { id, org_id: 'home-1', plant_id: plantId, question, photo_path: photoPath, status: 'answered', answer: this.reply.answer }, url); // prettier-ignore
      return send({ id });
    }
    if (path === '/functions/v1/new-plant') {
      this.drafted.push(body);
      const next = this.drafts.shift() ?? { error: 'not_open' };
      return send(next, 'error' in next ? 429 : 200);
    }
    const table =
      /^\/rest\/v1\/(plants|fertilisers|care_plans|plant_jobs|care_events|plant_questions)$/.exec(
        path,
      )?.[1];
    if (table && request.method() !== 'GET' && this.refuses.has(table))
      return fail(400, 'PGRST204');
    if (table) return send(this.rows(table, request.method(), body, url));

    const guarded = ['/auth/v1/signup', '/auth/v1/resend', '/auth/v1/recover'].includes(path);
    if (guarded || (path === '/auth/v1/token' && body.password)) {
      const token = body.gotrue_meta_security?.captcha_token;
      if (!token || this.usedTokens.has(token)) return fail(400, 'captcha_failed');
      this.usedTokens.add(token);
    }

    if (guarded) this.leadsTo = url.searchParams.get('redirect_to') ?? '';

    switch (path) {
      case '/auth/v1/signup':
        if (!this.users.has(body.email))
          this.users.set(body.email, { password: body.password, confirmed: false });
        this.emails.push({ to: body.email, kind: 'signup' });
        return send(this.user(body.email));
      case '/auth/v1/resend':
        this.emails.push({ to: body.email, kind: 'signup' });
        return send({});
      case '/auth/v1/recover':
        this.emails.push({ to: body.email, kind: 'recovery' });
        return send({});
      case '/auth/v1/token': {
        if (body.refresh_token) return fail(400, 'refresh_token_not_found');
        const user = this.users.get(body.email);
        if (!user || user.password !== body.password) return fail(400, 'invalid_credentials');
        if (!user.confirmed) return fail(400, 'email_not_confirmed');
        return send(this.session(body.email));
      }
      case '/auth/v1/user': {
        const email = this.whoami(route);
        if (request.method() === 'PUT') this.users.get(email)!.password = body.password;
        return send(this.user(email));
      }
      case '/auth/v1/logout':
        return route.fulfill({ status: 204, headers });
      case '/rest/v1/rpc/create_org':
        this.households.set(this.whoami(route), { id: 'home-1', name: body.p_name });
        return send('home-1');
      case '/rest/v1/memberships': {
        const home = this.households.get(this.whoami(route));
        return send(home ? [{ org_id: home.id, orgs: { name: home.name, time_zone: home.timeZone ?? 'Asia/Dubai' } }] : []); // prettier-ignore
      }
      case '/rest/v1/orgs': {
        const home = this.households.get(this.whoami(route))!;
        Object.assign(home, { name: body.name, timeZone: body.time_zone });
        return send([{ id: home.id }]);
      }
      case '/rest/v1/rpc/household_members':
        return send(this.membersOf(this.whoami(route)).map((m) => ({ ...m, user_id: `id-${m.email}`, created_at: '2026-12-01T00:00:00Z' }))); // prettier-ignore
      case '/rest/v1/rpc/set_member_role':
        this.membersOf(this.whoami(route)).find((m) => m.id === body.p_member)!.role = body.p_role;
        return route.fulfill({ status: 204, headers });
      case '/rest/v1/rpc/remove_member': {
        const all = this.membersOf(this.whoami(route));
        const [gone] = all.splice(all.findIndex((m) => m.id === body.p_member), 1); // prettier-ignore
        this.households.delete(gone!.email);
        return route.fulfill({ status: 204, headers });
      }
      case '/rest/v1/invitations':
        return send([...this.invitations.values()].map(({ id, name }) => ({ id, name, expires_at: '2026-12-31T10:00:00Z' }))); // prettier-ignore
      case '/rest/v1/rpc/create_invitation': {
        const token = createHash('sha256').update(body.p_name).digest('hex');
        this.invitations.set(token, { id: `i-${body.p_name}`, name: body.p_name, orgId: body.p_org }); // prettier-ignore
        return send(token);
      }
      case '/rest/v1/rpc/cancel_invitation':
        for (const [token, { id }] of this.invitations)
          if (id === body.p_id) this.invitations.delete(token);
        return route.fulfill({ status: 204, headers });
      case '/rest/v1/rpc/invitation_household': {
        const orgId = this.invitations.get(body.p_token)?.orgId;
        return send([...this.households.values()].find((h) => h.id === orgId)?.name ?? null);
      }
      case '/rest/v1/rpc/accept_invitation': {
        const me = this.whoami(route);
        const orgId = this.invitations.get(body.p_token)?.orgId;
        if (!orgId) return fail(400, 'invitation_over');
        if (this.households.has(me)) return fail(400, 'other_household');
        this.invitations.delete(body.p_token);
        this.households.set(
          me,
          [...this.households.values()].find((h) => h.id === orgId)!,
        );
        this.members.get(orgId)?.push({ id: `m-${me}`, email: me, role: 'member' });
        return send(orgId);
      }
      default:
        return send([]);
    }
  }
}
