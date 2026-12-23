# Security testing with Strix

Actively attack this app's OWN backend with [Strix](https://github.com/usestrix/strix), an open-source
AI pentest agent. This is the offensive companion to `docs/security.md` (the rules) and
`supabase/tests/` (which proves them in CI). It does not replace them — RLS correctness is still
asserted by pgTAP on every PR. Strix adds the "does it hold when someone attacks it" pass.

> Authorised testing only. Run against a LOCAL db or the TEST project. Never prod, never anyone else's system.

## Setup (once)

1. Start Docker.
2. `curl -sSL https://strix.ai/install | bash`
3. Point it at a **non-Claude** model (Claude wrote the code; a different model finds what it missed):
   `export STRIX_LLM="openai/gpt-5.4"` and `export LLM_API_KEY=...`
   (Local/free option: `export STRIX_LLM="ollama/<model>"` and `export LLM_API_BASE=http://localhost:11434`.)
4. Two attacker logins in two different orgs: `npm run seed:attackers` (refuses prod).

## Runs, cheapest first

1. **Code scan (no users needed):**
   `strix -n -t ./ --scan-mode quick --instruction "Supabase+Expo. Focus: supabase/migrations/*rls*.sql policies, the is_member/is_owner functions, create_org and any SECURITY DEFINER RPCs, Edge Functions (service-role use), src/lib auth. Flag authz gaps, with-check gaps, service-role misuse, injection, hardcoded secrets."`
2. **Multi-tenant IDOR (the important one)** against the TEST REST API:
   `strix -t https://<test-ref>.supabase.co/rest/v1/ --scan-mode deep --instruction "<two logins + the per-table matrix from docs/security.md: try cross-org read/write/delete, org_id spoofing; as a plain member try owner-only actions>"`
   Use only the publishable/anon key + user JWTs. **Never give Strix the service-role key.**
3. **Web pass (optional):** `strix -t <test web url> --scan-mode quick --instruction "authenticated; test XSS, CSRF, open redirect, session handling"`.

## In CI

`.github/workflows/strix.yml` runs the quick code scan weekly and when a PR is labelled `security`
(not every PR — it costs tokens, and pgTAP already proves RLS on every PR). Set repo secrets
`STRIX_LLM` and `STRIX_LLM_KEY`.

## Fix loop

Reproduce each finding by hand first (AI pentesters raise false alarms) → fix on a branch →
add a `supabase/tests/` case so it stays closed → re-run. Also run Supabase Security Advisor before each release.
