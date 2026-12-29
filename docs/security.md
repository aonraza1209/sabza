# Security rules (the "what must hold")

The offensive companion is `docs/SECURITY_TESTING.md`. CI proves these on every PR
(`supabase/tests/*.test.sql` + `.github/workflows/security.yml`).

## Tenant isolation (the crown jewel)

- Every org-owned table has `org_id` and RLS, forced on. Policies use `is_member(org_id)` / `is_owner(org_id)`.
- Org A can never select, insert, update or soft-delete Org B's rows. `org_id` is immutable after insert.
- A new table ships with its isolation test in the same PR. `00_rls_coverage.test.sql` fails CI if a
  table is added without RLS or without an `org_id` column (opt-outs listed there with a reason).

## Per-table access matrix

| Table                                                    | member may read                             | member may write           | owner only                   |
| -------------------------------------------------------- | ------------------------------------------- | -------------------------- | ---------------------------- |
| orgs                                                     | own household                               | —                          | name, time zone only         |
| memberships                                              | own household's                             | leave                      | change roles, remove members |
| plants, fertilisers, care_plans, plant_jobs, care_events | own household's                             | own household's            | —                            |
| plant_questions                                          | own household's                             | delete only (`deleted_at`) | —                            |
| ai_drafts                                                | own household's                             | —                          | —                            |
| ai_access                                                | own household's                             | —                          | —                            |
| invitations                                              | own household's, owners, never `token_hash` | —                          | make, cancel                 |
| plant-photos (storage)                                   | own household's                             | add only                   | —                            |

Members are changed only through `set_member_role()` and `remove_member()`, which never leave a household
without an owner. No role can write to `memberships` directly, so nobody can be added without agreeing:
`accept_invitation()` is the only way in, and it always makes a plain member. `household_members()` shows members each other's email.
Someone who left or was removed loses access at once; their device deletes its copy the next time it checks the login.

Invitations: a link with a 244-bit token, made by an owner, for one use within 7 days. The table keeps only its
hash, and owners can't read even that. `invitation_household()` is the one function signed-out people may call:
it gives the household's name to whoever holds a working link. Joining gives up a household only when it has
no plants and nobody else in it. An owner's open invitations end when they leave, are removed or become a member.

Households are created only through `create_org()`, which makes the caller the owner. Never add a policy
that lets users insert their own membership row: anyone could then take over any household.
No table allows hard deletes, and the signed-out role has no table rights.

Limits, far above what a household needs (`0013_limits.sql`): one household for each person, a number of rows
in each table that members add to (deleted ones count), and 200 MB of photos. A new table that members
can add to gets a `limit_rows` trigger.

<!-- Add every table here. Strix instructions are generated from this matrix. -->

## Secrets

- Only `EXPO_PUBLIC_*` (publishable/anon keys) may reach the browser. Service-role and provider keys
  live only in Edge Function secrets / Cloudflare env. gitleaks runs in CI. Rotate anything ever committed.

## The AI service

- The Anthropic key is the Edge Function secret `ANTHROPIC_API_KEY`. The app never sees it.
- `ask-plant` checks the login, then `start_question` checks the household and its monthly limit and sets money aside, and only then is the AI asked. `finish_question` puts in the real cost. Only the service role can call these two.
- A household can ask only with a row in `ai_access`. Until step 6b, that is one household. The $5 limit on the Anthropic workspace is the backstop.
- Answers are checked with `readAnswer` on the server and again in the app, and shown as plain text. They only ever offer changes.
- `new-plant` works the same way with `start_draft` and `finish_draft`. Both functions share one monthly limit (`ai_spent`).
- The Pl@ntNet key is the secret `PLANTNET_API_KEY`. It goes in the address of the request, so that address is never logged. Leave "expose my API key" off at Pl@ntNet.
- A photo of a new plant goes to Anthropic and Pl@ntNet and isn't stored by the function. The app stores it only when the plant is added.
- The app shows a notice about where the data goes before the first question, and before the first photo of a new plant, on each device.
- No question, answer or key is written to the function's log.

## Auth

- New passwords are checked against Pwned Passwords in the app: only the first 5 characters of the hash
  leave the device. Someone calling Supabase directly can skip it, which only weakens their own account.
  Turn on Supabase's own check too if the project moves to the paid plan.
- Supabase itself refuses a login, sign-up or reset without a Turnstile token.
- Email confirmation on (prod),
  redirect URLs limited to own domains, rate limits on login and Edge Functions.

## Web

- `public/_headers` sets CSP (self + Supabase, Turnstile and Pwned Passwords only), HSTS, nosniff, Referrer-Policy,
  Permissions-Policy, frame-ancestors none. Never render user/AI content as raw HTML.
