# Sabza design — FROZEN 2026-12-23

The look changed on 2026-12-23: Aon picked mock-up A, "Frosted" ([mock-ups](https://claude.ai/artifact/RF7ZkHpcAT9DyJzdQYa4Wp)).

Source of truth for the look: this file, then the mock-ups. On phones, Today, Plants, Plant and Schedule follow the "Photo board" mock-up, which Aon picked the same day to avoid long scrolling ([mock-ups](https://claude.ai/artifact/XvBVuTeictTsAyBXqwJpdn), row A). For behaviour, and for screens the mock-ups don't show: `design/tracker/index.html`, the working tracker. Its plant data and photos live online, not in this repo. Changes after this date go through the decision log in BUILD_PLAN.md.

## Brand

Name: Sabza, "greenery" in Urdu and Persian. An aonbuilds product: it follows the aonbuilds guide, with Sabza's greens in place of navy and lime in place of gold.

**Logo: placeholder until Aon supplies the real one.** A rounded tile with the letter S in the heading font, beside the word "Sabza". Lime on deep green in light, deep green on lime in dark. Keep it in one component, so replacing it is one change. The app icons are drawn from it by `scripts/make-icons.mjs`.

## Direction

"Frosted": flat and calm. A deep green band at the top of each main screen, a white working area below it, and lime for the current place. Hairlines instead of shadows. Glass only on what floats over content. The plants' own photos are the only pictures. Signature element: a photo shelf sorted with the driest plant first.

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

- **Glass:** white at 90% (#FFFFFF) in light, #12241C at 90% in dark. Blur 16, saturation 140%, 1 px line border, no shadow. Sheets are 94% opaque. Never below 90%, so text stays readable over anything. Without blur support, use solid bg in light and surface in dark. Behind a sheet: #0C1A14 at 50%.
- **Type:** Syne 700 for titles and the word Sabza, Manrope 400 and 700 for everything else. Bundle both with the app; the security headers block outside fonts.
- **Sizes:** body 16, small 14, heading 20 (Manrope 700), title 32 on phone and 44 on desktop.
- **Spacing:** 4, 8, 16, 24, 32. **Corners:** 8 buttons and fields, 12 small photos and messages, 14 cards, 22 phone sheets, full for the bottom bar and the current place.
- **Breakpoints:** 600 phone, 860 bottom bar moves into the top bar, 1160 two columns.
- **Motion:** one easing, `cubic-bezier(.22, 1, .36, 1)`. Page changes fade in and sheets slide up (0.5 s); cards lift 3 px under the mouse. Signature moment: the drop fills when "Watered" is tapped, then the row closes (about 1.3 s; Undo works throughout). With reduced motion on, nothing moves.
- **Icons:** Lucide line icons, 1.75 stroke, 20 px, always with a word. Only Close may stand alone, with a label for screen readers.

## Components

- **Top bar:** glass, fixed. Logo and Log care; on desktop also the places. Replaces the side rail.
- **Bottom bar (phones):** a floating glass pill with the places. The current one is lime with bold text. While plants are selected, its place is taken by "Watered 3", "Still wet" and "Clear". On phones the icon sits above its word, so four places fit.
- **Photo tile (phones):** photo, name, one or two lines. The whole tile is the button. Three across; two when there are four plants or fewer. Selected: green ring and a lime "Selected" mark. Logged: faded photo with "Watered" or "Still wet", in the same place until the day ends.
- **Segments (phones):** switch between parts of a screen that would otherwise be stacked. Only the current part is filled.
- **Short screens (phones):** with a dozen plants, what a screen is for fits above the bottom bar on a 390 × 844 phone, without scrolling. Rarely used buttons, log out and the footer may sit below.
- **Buttons:** primary (filled), standard (outlined), text. At least 44 px high, 48 px on phones.
- **Task row:** photo, name, one line of guidance, actions. On phones the actions fill the row underneath.
- **Shelf card:** photo, name, next soil check. Late checks turn pink.
- **Timeline:** one row per plant, one column per day. Filled drop: from the log. Outlined drop: estimate. Square: other care.
- **Dialog:** centred on desktop, slides up from the bottom on phones.
- **Message bar:** glass; confirms each action with Undo for 8 seconds.
- **Footer:** "© 2026 aonbuilds" (the year updates itself) and "Powered by" with the real aonbuilds wordmark file. The ink and navy file in light, the white and gold file in dark; never retyped or recoloured. At the end of every page and on the account screens, clear of the bottom bar.

## Screens

| Screen                                                                              | Phone                                                                                               | Desktop                                                | States                                                          |
| ----------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- | ------------------------------------------------------ | --------------------------------------------------------------- |
| Today                                                                               | Photo board: tap plants, log together; other jobs in a sheet                                        | Tasks beside the 14-day timeline                       | Loading, nothing due, failed to load, offline                   |
| Plants                                                                              | Three-column photos, search, fair or poor marked                                                    | Wider grid                                             | No plants, no match, archived                                   |
| Plant                                                                               | Small photo, soil check with Ask, then Jobs, Schedule, Log, Light or Details                        | Photo beside the details                               | Not found, archived                                             |
| Schedule                                                                            | Days ahead (7), or Other care                                                                       | 21 days, then other care                               | No plants                                                       |
| Log                                                                                 | Filter by plant, grouped by day                                                                     | Same                                                   | Empty, edit or delete an entry, undo                            |
| Settings                                                                            | Household, members, invitations (owners), log out, one under the other. Opens from the end of Today | Same, one narrow column. Also in the top bar from 1160 | Loading, offline, alone, only owner, not an owner               |
| Invitation                                                                          | The account page's frame: the household, then Join, or Sign up and Log in                           | Same as the account pages                              | Loading, ended, offline, already in another household           |
| Account: welcome, log in, sign up, check email, reset, new password, name household | Green name band, then one short form                                                                | Green panel with the mark beside the form              | Field errors, wrong details, unconfirmed, expired link, offline |
| Add from a photo                                                                    | Bottom sheet: photo, names to choose from, then the draft in short parts, each with Change          | Dialog                                                 | Notice, waiting, unclear photo, names disagree, limit, offline  |
| Install                                                                             | Button at the end of Today and in Settings; numbered steps in a bottom sheet                        | In Settings, only where the browser can install        | Browser asks itself, iPhone steps, Android steps, installed     |
| Log care, Edit plant                                                                | Bottom sheet                                                                                        | Dialog                                                 | Field errors, delete, undo                                      |

## Anti-patterns

Emoji icons, gradients, glass on cards or panels, shadows, progress rings, colour as the only signal, "water now" wording, hidden actions behind swipes.

## Decided questions

1. A plant with no log shows "Check soil today", not "overdue".
2. "Skip" moves a task on but isn't counted as care.
3. The longer-interval suggestion is offered; it never applies itself.

## Missing designs (create just before each build)

Sabza logo (Aon is supplying it), accept invitation, email reminders, export, delete account, privacy policy, the final app icons.
