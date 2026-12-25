# Sabza: chat handoff (2026-12-24)

## State

Sabza is a plant care app for Aon's household: what needs care today, and a log of what was done. It is live as a test version. You can sign up, log in, reset a password, name a household, and list, add, edit, archive and import plants with photos. Aon has logged in and imported his 11 plants.

**Today and Log care are built (7c).** The online tracker stays in use until Aon has brought its log over: tracker > Log > Copy as CSV, then Sabza > Plants > Import tracker log.

**The care schedule editor and the fertiliser plan are built (7b).** They need migration `0007_feeding.sql`.

**The Frosted look is built (7f).** The logo is a placeholder in `src/ui/Logo.tsx` until Aon supplies the real one.

**Light needs are built (7g).** They need migration `0008_light.sql`.

**The care log is built (7d).** A Log tab for every plant, and each plant's own on its page. Entries can be changed or deleted.

**Ask about a plant is built (7h).** It needs migration `0009_ask.sql` and the `ask-plant` function. Aon tried it: the answer was good.

**Add a plant from a photo is built (7i).** It needs migration `0010_new_plant.sql` and the `new-plant` function.

**Settings, members and invitations are built (7e, 8, 9a).** They need migrations `0011_members.sql` and `0012_invitations.sql`.

**Next: export, delete account and the privacy policy (9b).**

## Done, in order

1. Identified 11 plants from Aon's photos and made the online tracker
2. Build plan, comparison with existing apps (Monstera as a reference only), frozen design
3. Project set-up, automatic checks, database with access rules
4. Data layer: works offline and syncs between devices
5. Accounts, with email and password (PR #18)
6. Plants, photos and import (PR #19)
7. Today, Log care and the tracker's log
8. Care schedule editor and the fertiliser plan
9. The Frosted look
10. Shorter phone screens
11. Light needs
12. Care log
13. Ask about a plant
14. Add a plant from a photo

## Where things live

| What              | Where                                                                                                              |
| ----------------- | ------------------------------------------------------------------------------------------------------------------ |
| Live test site    | https://sabza.aonbuilds.com (backup: https://sabza.aonraza235.workers.dev)                                         |
| Code              | https://github.com/aonraza1209/sabza, on Aon's PC in `C:\Projects\plant-care`                                      |
| Database, logins  | Supabase project `sabza-test` (`aafxksjolmfxyxzhxybn`). No production project yet                                  |
| Hosting           | Cloudflare Workers, `sabza`. Publishes when a pull request is merged                                               |
| Tracker           | https://claude.ai/artifact/4ZGFqWGG4HZLA5uQpjfwvm. Its database holds `plants` and `events` (never overwrite them) |
| Build plan        | https://claude.ai/artifact/SRmmfoXSqnotgq4Cxz7ACY                                                                  |
| Decisions, status | `BUILD_PLAN.md` and `BUILD.md`                                                                                     |

## How we work

- Claude builds one step on its own branch and opens a pull request. Aon is the only one who merges.
- After a merge that changes the database, Aon runs `git checkout main`, `git pull`, `npm ci` and `npx supabase db push --remote` in PowerShell.
- Explain things in plain language, with exact steps to click or type.
- Never put passwords or secret keys in chat or in the code.

## Remaining steps

1. 9b Export, delete account, privacy policy
2. 10 Install on phones, 11 daily email
3. 12-14 Design pass, release checks, production

## Watch

- **Before anyone else signs up (6b):** the code is built. CAPTCHA protection is on. Check with Aon that Resend is set up in Supabase (`docs/AUTH.md`).
- **app-starter still has a serious hole:** any signed-in user can make themselves an owner of any household or organisation. It is fixed in Sabza only. Hisab is live and hasn't been checked. Aon has been offered a read-only check and hasn't answered.
- `sabza.aonbuilds.com` is live. Check that Supabase's Site URL and redirect URLs have it too, or email links go to the old address.
- Not tested yet: a real iPhone.
- The reference test (4b) waits for 2-3 weeks of tracker entries.
- Replaced photos stay in storage. Step 9 must delete them with the account.
- Dependabot's "Bump" pull requests can wait.

## How to resume

> Read docs/CHAT_HANDOFF.md, CLAUDE.md, DESIGN.md and the Project status in BUILD_PLAN.md in github.com/aonraza1209/sabza. Tell me in a few lines where we are, then do the next step.
