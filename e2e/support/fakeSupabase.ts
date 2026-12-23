// A stand-in for Supabase, so these tests run anywhere. e2e-real/ checks the real one.
import type { Page, Route } from '@playwright/test';

const HOST = 'https://placeholder.supabase.co';
const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');

export class FakeSupabase {
  users = new Map<string, { password: string; confirmed: boolean }>();
  households = new Map<string, { id: string; name: string }>();
  emails: { to: string; kind: 'signup' | 'recovery' }[] = [];
  offline = false;

  constructor(private readonly page: Page) {}

  async start() {
    await this.page.route(`${HOST}/**`, (route) => this.answer(route));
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
    const expires_at = Math.floor(Date.now() / 1000) + 3600;
    const claims = { sub: `id-${email}`, email, role: 'authenticated', exp: expires_at };
    const access_token = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64(claims)}.c2ln`;
    return { access_token, token_type: 'bearer', expires_in: 3600, expires_at, refresh_token: 'r', user: this.user(email) }; // prettier-ignore
  }
  private whoami(route: Route) {
    const token = route.request().headers()['authorization']?.split('.')[1] ?? '';
    return JSON.parse(Buffer.from(token, 'base64url').toString() || '{}').email as string;
  }
  private async answer(route: Route) {
    if (this.offline) return route.abort('internetdisconnected');
    const request = route.request();
    const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*' }; // prettier-ignore
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 200, headers });
    const send = (json: unknown, status = 200) => route.fulfill({ status, headers, json });
    const fail = (status: number, code: string) => send({ code: status, error_code: code, msg: code }, status); // prettier-ignore
    const path = new URL(request.url()).pathname;
    const body = request.postDataJSON?.() ?? {};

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
        return send(home ? [{ org_id: home.id, orgs: { name: home.name, time_zone: 'Asia/Dubai' } }] : []); // prettier-ignore
      }
      default:
        return send([]);
    }
  }
}
