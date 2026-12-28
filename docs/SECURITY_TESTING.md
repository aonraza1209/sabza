# Security testing

Attack this app's OWN code and a LOCAL copy of it. This is the offensive companion to
`docs/security.md` (the rules) and `supabase/tests/` (which proves them in CI).

> Only ever attack a local Supabase (`supabase start`) and a local build. Never the live site, and never
> a Supabase project online, whatever it is called: `sabza-test` holds real plants. Never anyone else's system.

This repository is public, and so are its workflow logs. Keep findings that aren't fixed yet out of issues,
pull requests, commits and logs. Strix therefore runs on your own machine, not on GitHub.

## On GitHub, free

- **CodeQL** (`codeql.yml`), **Semgrep**, **gitleaks** and `npm audit` (`security.yml`): every PR and weekly.
  CodeQL's alerts are under Security > Code scanning, for people with write access only.

## The local copy

1. Start Docker, then `supabase start`. `supabase status` shows the address and keys.
2. Build the app with that address and the publishable key (docs/TEST_PLAN.md, "Real login"), then
   `npx wrangler dev`, which also sends the security headers in `public/_headers`.
3. Two attackers in two households: `npm run seed:attackers`. It refuses any address that isn't local.

Point `supabase/functions/.env` at the stand-ins from docs/TEST_PLAN.md, so no test pays for AI.

## ZAP: a running app, from the outside (free)

[ZAP](https://github.com/zaproxy/zaproxy) runs from the Docker image `zaproxy/zap-stable`.

- The pages: `zap-full-scan.py -t <local app>`
- The API, signed in as one attacker: `zap-api-scan.py -t <local api>/rest/v1/ -f openapi`, with the
  `apikey` and `Authorization` headers added by ZAP's replacer.

## Strix: before a release (costs AI tokens)

[Strix](https://github.com/usestrix/strix) is an AI pentest agent. Use a non-Claude model: Claude wrote the
code, and another model finds what it missed. Set a limit with `--max-budget`, and `STRIX_TELEMETRY=0`.

1. **Code:** `strix -n -t ./ --scan-mode quick --instruction "Supabase+Expo. Focus: access rules and SECURITY DEFINER functions in supabase/migrations, Edge Functions (service-role use), src/lib/auth."`
2. **Between households:** `strix -t http://localhost:54321/rest/v1/ --scan-mode deep --instruction "<two logins + the per-table matrix from docs/security.md: try cross-household read/write/delete, org_id spoofing; as a plain member try owner-only actions>"`

Never give a tool the secret (service-role) key.

## Fix loop

Reproduce each finding by hand first (scanners raise false alarms) → fix on a branch →
add a `supabase/tests/` case so it stays closed → re-run. Also run Supabase Security Advisor before each release.
