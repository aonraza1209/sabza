# Build progress

Details of 7b and 7f to 7i, and the order to build them: `BACKLOG.md`.

- [x] 0 Template scaffolded (Expo web, CI, security workflows)
- [x] 1 Set-up: name, tokens, PRODUCT.md, DESIGN.md frozen, care rules with tests
- [ ] 2 Accounts (GitHub, Supabase test + prod + region, Cloudflare Workers + domain, Turnstile, MFA everywhere)
- [x] 3 Schema, rules and test plan in docs/
- [x] 4 Database: tables, access rules, isolation tests
- [ ] 4b Reference test from the tracker's log (after 2-3 weeks of entries)
- [x] 5 Data layer + two-device sync test
- [x] 6 Auth: sign up, confirm, log in, reset password, create household (E2E, also against real Supabase)
- [ ] 6b Before anyone else signs up: Turnstile, own email sender, leaked-password protection
- [x] 7a Plants list, add and edit plant, photos, import the 11 plants
- [x] 7b Care schedule editor, with a fertiliser plan for each plant (backlog 1)
- [x] 7c Today and Log care, and bring over the tracker's log
- [x] 7d Plant page and Log
- [ ] 7e Schedule (the tab with the days ahead is built; "then other care" is left)
- [x] 7f Brand refresh: aonbuilds, in green (backlog 2)
- [x] 7g Light needs (backlog 3)
- [x] 7h Ask about a plant, with a photo (backlog 4)
- [x] 7i Add a plant from a photo (backlog 5)
- [ ] 8 Settings and household members
- [ ] 9 Invitations / export / delete account / privacy policy
- [ ] 10 PWA (manifest, icons, service worker, install screen)
- [ ] 11 Daily email
- [ ] 12 Pre-ship design pass
- [ ] 13 Release gate (full E2E, Gemini audit, Strix, security checklist)
- [ ] 14 Ship: production deploy → device tests → v0.1.0
- [ ] Later: phone push, app stores

## Commands

- `npm run lint | typecheck | format:check | test | build:web | e2e`
- Database (needs Docker): `npm run db:start | db:reset | db:test | db:lint | db:types`
- Two-device sync (needs `supabase start`): `SYNC_TEST_KEY=<local publishable key> npm run test:sync`
- E2E: `npm run build:web`, then `npm run e2e`. Against a preview, set `E2E_BASE_URL`.
