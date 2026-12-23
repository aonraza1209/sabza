# Security rules (the "what must hold")

The offensive companion is `docs/SECURITY_TESTING.md`. CI proves these on every PR
(`supabase/tests/*.test.sql` + `.github/workflows/security.yml`).

## Tenant isolation (the crown jewel)

- Every org-owned table has `org_id` and RLS, forced on. Policies use `is_member(org_id)` / `is_owner(org_id)`.
- Org A can never select, insert, update or soft-delete Org B's rows. `org_id` is immutable after insert.
- A new table ships with its isolation test in the same PR. `00_rls_coverage.test.sql` fails CI if a
  table is added without RLS or without an `org_id` column (opt-outs listed there with a reason).

## Per-table access matrix

| Table                                                    | member may read | member may write | owner only                  |
| -------------------------------------------------------- | --------------- | ---------------- | --------------------------- |
| orgs                                                     | own household   | —                | rename, time zone           |
| memberships                                              | own household's | —                | add, change, remove members |
| plants, fertilisers, care_plans, plant_jobs, care_events | own household's | own household's  | —                           |
| plant-photos (storage)                                   | own household's | add only         | —                           |

Households are created only through `create_org()`, which makes the caller the owner. Never add a policy
that lets users insert their own membership row: anyone could then take over any household.
No table allows hard deletes, and the signed-out role has no table rights.

<!-- Add every table here. Strix instructions are generated from this matrix. -->

## Secrets

- Only `EXPO_PUBLIC_*` (publishable/anon keys) may reach the browser. Service-role and provider keys
  live only in Edge Function secrets / Cloudflare env. gitleaks runs in CI. Rotate anything ever committed.

## Auth

- Leaked-password protection on, email confirmation on (prod), Turnstile on auth screens,
  redirect URLs limited to own domains, rate limits on login and Edge Functions.

## Web

- `public/_headers` sets CSP (self + Supabase/Turnstile/Clerk only), HSTS, nosniff, Referrer-Policy,
  Permissions-Policy, frame-ancestors none. Never render user/AI content as raw HTML.
