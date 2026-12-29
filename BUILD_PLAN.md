# Sabza — Build Plan

Full plan: https://claude.ai/artifact/SRmmfoXSqnotgq4Cxz7ACY. Details: `docs/RULES.md`, `docs/SCHEMA.md`, `docs/security.md`, `docs/TEST_PLAN.md`.

## Project status (updated 2026-12-24)

### Done

- Project set up from app-starter, design tokens in place, placeholder Home
- Care rules in `packages/core`, with tests
- Database schema, access rules and database tests
- GitHub checks, Supabase test project and Cloudflare hosting
- Data layer: offline saving and sync between devices (`docs/DATA.md`)
- Accounts and the first household (`docs/AUTH.md`)
- Plants: list, search, add, edit, archive, photos, import from a file
- Today: care due, one-tap logging with Undo, Log care, the days ahead, and the tracker's log by paste
- Care schedule editor, and a fertiliser plan for each plant with amounts
- Schedule: the days ahead for every plant, then all other care grouped by task and date
- Settings: the household's name and time zone, its members and their roles, leaving, and log out
- Invitations: an owner sends a link that works once; the person signs up or logs in, and joins
- Sign-up protection: a robot check, a leaked-password check, and Sabza's own email sender
- Light needs for each plant, and a note when its spot doesn't suit it
- Shorter phone screens: Today as a photo board, a Schedule tab, compact Plants and plant pages
- Care log: every plant's history, on its own tab and on the plant's page, with entries that can be changed or deleted
- Ask about a plant, with a photo: answered by Claude, with a monthly limit kept on the server
- Add a plant from a photo: named by Claude, checked by Pl@ntNet, with a drafted care plan to approve
- The Frosted look, with a placeholder logo (`src/ui/Logo.tsx`) and the aonbuilds footer
- Install on phones: icons, steps for each kind of phone, and the app opens without a connection (`docs/INSTALL.md`)

### Next action

Install Sabza on a real iPhone and Android phone (`docs/INSTALL.md`). Then step 11, the daily email, which needs Resend (`docs/AUTH.md`). The rest of step 9 (export, delete account, privacy policy) waits until other people use the app, and must be done before step 14.

### Remaining steps

See BUILD.md for the list, and `BACKLOG.md` for the build order and details of the five items Aon added on 2026-12-23.

### Decisions

| Decision                                                                      | Reason                                                                                                                                            | Replaces                                  |
| ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| Build from app-starter; use Monstera only as a reference                      | Keeps one stack with Hisab and the app store route                                                                                                | Forking Monstera                          |
| Keep the starter's `orgs` / `org_id` names for the household                  | The starter's guards and tests rely on them                                                                                                       | `households` / `household_id` in the plan |
| `plant_jobs` table for one-off jobs                                           | The tracker needs them, and they have no interval                                                                                                 | Not in the plan                           |
| `boost_days` / `boost_until` on care plans                                    | Weekly pest checks for a month                                                                                                                    | `paused_until` in the plan                |
| Repot pause for fertiliser is calculated                                      | A stored pause could disagree with the log                                                                                                        | `paused_until` in the plan                |
| Remove money and paid-plan code                                               | The app has neither                                                                                                                               | Starter defaults                          |
| Only an owner can add members; `create_org()` adds the first owner            | The starter let anyone make themselves an owner of any household                                                                                  | Starter policy                            |
| Email reminders before phone push                                             | Works on every device                                                                                                                             | —                                         |
| App name is Sabza; the folder stays `C:\Projects\plant-care`                  | "Greenery" in Urdu and Persian; chosen before the first commit                                                                                    | Plant Care                                |
| The look is "Frosted", from mock-up A; the logo is a placeholder              | Aon chose it on 2026-12-23 and will supply a proper logo later                                                                                    | Gabarito, Figtree and the side rail       |
| Questions are answered by Claude Opus 5.6, at most $5 a month                 | Aon agreed on 2026-12-24. One service can answer questions and draft care plans                                                                   | —                                         |
| Plant names get a second check from Pl@ntNet, and share the $5 a month        | Aon agreed on 2026-12-24. Pl@ntNet is free up to 500 a day and names plants only                                                                  | —                                         |
| "Ask" sits beside Watered and Still wet, with a speech-bubble icon on desktop | It is about the plant in front of you, and a sixth segment doesn't fit a phone                                                                    | Not in the mock-ups                       |
| CI: Postgres 17, pinned tool versions, `overrides` for plist and parse5       | Starter settings were out of date; the overrides clear known security holes until Expo updates                                                    | Starter CI settings                       |
| Host on Cloudflare Workers static assets                                      | Cloudflare points new projects there; `wrangler.jsonc` replaces the `_redirects` file                                                             | Cloudflare Pages                          |
| Own Supabase connector on Legend State `syncedCrud`                           | The ready-made plugin drops offline changes in Safari and resends unchanged fields                                                                | `syncedSupabase`                          |
| `care_events.logged_at`                                                       | Orders same-day entries made offline                                                                                                              | `created_at`                              |
| Email and password only                                                       | Google needs extra set-up and can be added later                                                                                                  | Email + Google in the plan                |
| Photos are kept on the device and sent when online                            | Adding and seeing them works offline                                                                                                              | Signed links                              |
| Old photos stay in storage                                                    | Undo works; step 9 must delete them with the account                                                                                              | —                                         |
| Plants come in through a file, not the code                                   | His photos and plants stay out of the repo and the app                                                                                            | Built-in list                             |
| Icons drawn with plain SVG on the web                                         | `react-native-svg` fails the dependency audit                                                                                                     | —                                         |
| Implicit email links                                                          | They must work when a phone opens them in another browser                                                                                         | PKCE                                      |
| Today and Log care (7c) before the schedule editor (7b)                       | Lets Aon stop using the tracker sooner                                                                                                            | The order in BUILD.md                     |
| The tracker's log comes in by pasting its "Copy as CSV"                       | Works any day, also twice, without touching the tracker's data                                                                                    | A one-off copy by Claude                  |
| Settings opens from the end of Today, and from the top bar on wide screens    | It is rarely needed, and a fifth place doesn't fit the phones' bottom bar                                                                         | Placeholder Home                          |
| Photo identification and AI questions are planned steps                       | Aon asked for them on 2026-12-23; spending still needs a yes                                                                                      | "Not in v1" in PRODUCT.md                 |
| `fertilisers` table                                                           | The label's dose is typed once and used by every plant                                                                                            | A dose on each plan                       |
| The schedule is edited in a sheet from the plant's page                       | Same pattern as Edit plant, so no new kind of screen                                                                                              | —                                         |
| Phone screens are short: photo board, Schedule tab, tabs on a plant           | Aon chose mock-up A, "Photo board", on 2026-12-23, to avoid long scrolling. No new packages: GSAP, Lenis, Three.js and React Bits don't help here | One long Today page on phones             |
| Icons sit above the words in the phones' bottom bar                           | Log is the fourth place, and four don't fit side by side                                                                                          | Icons beside the words                    |
| Members are shown by email                                                    | Names would be one more thing to fill in, and an email can't be mistaken for someone else                                                         | Display names                             |
| Members are changed only through database functions                           | Nobody can be added without agreeing, and a household always keeps an owner                                                                       | Direct access for owners                  |
| The app looks up leaked passwords itself                                      | Supabase's check needs the paid plan; Pwned Passwords is free                                                                                     | Leaked-password protection in Supabase    |
| Email goes through Resend, from sabza@aonbuilds.com                           | Free up to 100 a day, and the daily email can use it too                                                                                          | Supabase's own sender                     |
| Invitations are links, not emails sent by Sabza                               | Aon can send one in any chat app, and no address is typed or stored                                                                               | An email invitation                       |
| An account is in one household                                                | Every screen shows one; switching isn't needed for one home                                                                                       | —                                         |
| Own small service worker, no Workbox                                          | About 100 lines, and it keeps only the app's public files                                                                                         | A new package                             |
| Step 10 before the rest of step 9                                             | Aon doesn't need other people on the app yet (2026-12-26)                                                                                         | The order in BUILD.md                     |

### Open items / risks

- **Before anyone else signs up:** the settings in `docs/AUTH.md` must be on. CAPTCHA protection is, since 2026-12-24.
- **Fix app-starter:** its `memberships_insert` policy has the same hole. Check Hisab and any other app made from it.
- Check that the Supabase plan has room for two more projects.
- Reference test waits for 2-3 weeks of tracker entries.
- The app icons use the placeholder logo: change `scripts/make-icons.mjs` when the real one arrives.
- Closing the window before "Add plant" loses the draft, though it was paid for.

### Working files & links

Tracker: https://claude.ai/artifact/4ZGFqWGG4HZLA5uQpjfwvm. Live test site: https://sabza.aonbuilds.com (backup: https://sabza.aonraza235.workers.dev). Supabase: the real project's reference is `aafxksjolmfxyxzhxybn`; previews use a separate test project (docs/PUBLISHING.md).

### How to start a session

> Read CLAUDE.md and BUILD_PLAN.md → Project status. Plan mode. Task: <ONE step>. Only read: <files>. Branch: <type/name>.

### Placeholders (not scheduled)

Phone push, stock list, sensors, app stores.
