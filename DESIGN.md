# Sabza design — FROZEN 2026-12-23

Source of truth for layout and behaviour: `design/tracker/index.html`, the working tracker. Its plant data and photos live online, not in this repo. Changes after this date go through the decision log in BUILD_PLAN.md.

## Brand

Name: Sabza, "greenery" in Urdu and Persian. Mark: a two-leaf sprout, drawn as a line icon. App icons are still the starter's placeholders (see Missing designs).

## Direction

Deep green header and navigation, white working area, lime for the current place and main action. The plants' own photos are the only pictures. Signature element: a photo shelf sorted with the driest plant first.

## Tokens

Mirrored in `src/theme/tokens.ts`.

| Token                | Light             | Dark              |
| -------------------- | ----------------- | ----------------- |
| bg / surface         | #FFFFFF / #EEF5EC | #0C1A14 / #15281F |
| text / muted         | #11261C / #4C6256 | #EAF3EA / #A9BFB1 |
| line / field border  | #D3E0D3 / #85998B | #2A4236 / #5D7A69 |
| primary / on primary | #17663F / #FFFFFF | #D9EC7A / #11261C |
| water / warning      | #0B6A94 / #8A4B00 | #7FCDF0 / #FFC987 |
| danger / its surface | #B3261E / #FDEAE7 | #FFB1A6 / #3C1C18 |

Brand colours, same in both themes: deep #113C2B, raised #1B5139, lime #D9EC7A.

- **Type:** Gabarito 600 for headings, Figtree 400-700 for text. Bundle both with the app; the security headers block outside fonts.
- **Sizes:** body 16, small 14 (navigation labels 13), heading 21-24, title 27 on phone and up to 46 on desktop.
- **Spacing:** 4, 8, 16, 24, 32. **Corners:** 8, 12, 18, and 22 for sheets.
- **Breakpoints:** 600 phone, 860 bottom bar becomes side rail, 1160 two columns.
- **Motion:** none beyond native scrolling and sheets.

## Components

- **Buttons:** primary (filled), standard (outlined), text. At least 44 px high, 48 px on phones.
- **Task row:** photo, name, one line of guidance, actions. On phones the actions fill the row underneath.
- **Shelf card:** photo, name, next soil check. Late checks turn pink.
- **Timeline:** one row per plant, one column per day. Filled drop: from the log. Outlined drop: estimate. Square: other care.
- **Dialog:** centred on desktop, slides up from the bottom on phones.
- **Message bar:** confirms each action with Undo for 8 seconds.

## Screens

| Screen                                                                              | Phone                                          | Desktop                                   | States                                                          |
| ----------------------------------------------------------------------------------- | ---------------------------------------------- | ----------------------------------------- | --------------------------------------------------------------- |
| Today                                                                               | Shelf, filter, tasks, then 7 days              | Tasks beside the 14-day timeline          | Loading, nothing due, failed to load, offline                   |
| Plants                                                                              | Two-column photo grid, search                  | Wider grid                                | No plants, no match, archived                                   |
| Plant                                                                               | Photo, condition, actions, jobs, plan, history | Photo beside the details                  | Not found, archived                                             |
| Schedule                                                                            | 10 days, then other care                       | 21 days, then other care                  | No plants                                                       |
| Log                                                                                 | Filter by plant, grouped by day                | Same                                      | Empty                                                           |
| Account: welcome, log in, sign up, check email, reset, new password, name household | Green name band, then one short form           | Green panel with the mark beside the form | Field errors, wrong details, unconfirmed, expired link, offline |
| Log care, Edit plant                                                                | Bottom sheet                                   | Dialog                                    | Field errors, delete, undo                                      |

## Anti-patterns

Emoji icons, gradients, progress rings, colour as the only signal, "water now" wording, hidden actions behind swipes.

## Decided questions

1. A plant with no log shows "Check soil today", not "overdue".
2. "Skip" moves a task on but isn't counted as care.
3. The longer-interval suggestion is offered; it never applies itself.

## Missing designs (create just before each build)

Accept invitation, settings, household members, email reminders, export, delete account, install on iPhone, privacy policy, offline, app icons.
