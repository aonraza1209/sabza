# Test plan

End-to-end, at phone and desktop width, each added with its screen:

1. Sign up, verify, create a household
2. Log in, reset a password
3. Add a plant with its care schedule
4. Mark watering done and see the next date
5. Choose "Still wet" and see the check return in two days
6. Log a repot and see fertiliser pause
7. Invite a member, who then logs care
8. Export data
9. Delete the account

**Reference test (open):** replay the tracker's log and get the same due dates. Needs 2-3 weeks of real entries: Log > Copy as CSV.

**Database tests:** `supabase/tests`. Every new table ships with its isolation test.

**Manual:** log care offline on one device, then sync with a second. Install on a real iPhone and Android phone (`docs/INSTALL.md`).

## Real login

`e2e-real/` signs up, opens the real emails, saves a plant with a photo and resets a password against a local Supabase. CI runs it. Locally, with Docker:

1. `supabase start`, then `supabase status` for the address and publishable key
2. Build with those two values set: `npm run build:web`
3. `npm run e2e:real`

`e2e/auth.spec.ts` covers the same screens and the error cases with a stand-in Supabase, so it runs anywhere.

## The robot check

The browser tests answer for Cloudflare and refuse a login without a fresh token, so build with any `EXPO_PUBLIC_TURNSTILE_SITE_KEY` for `npm run e2e`. The real-login tests run without one. To try the real widget, use Cloudflare's test key `1x00000000000000000000AA`.

## The AI service

`ask.test.ts` and `newPlant.test.ts` in `tests/integration` run the real functions against a local Supabase, with stand-ins for Anthropic and Pl@ntNet, so tests never cost money. Before `supabase start`, create `supabase/functions/.env` (git-ignored) with:

```
ANTHROPIC_API_KEY=stand-in
ANTHROPIC_BASE_URL=http://host.docker.internal:54390
PLANTNET_API_KEY=stand-in
PLANTNET_URL=http://host.docker.internal:54391
```

They run with `npm run test:sync`, which also needs `SYNC_TEST_ADMIN_KEY`, the local secret key. How good real answers are is checked by hand, on the test project.
