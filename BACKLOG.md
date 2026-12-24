# Backlog

What Aon asked for on 2026-12-23, in the order given. Tick steps in BUILD.md; keep the detail here. All five are built.

## Build order

| Order | Step                                       | BUILD.md | Why here                                                                    |
| ----- | ------------------------------------------ | -------- | --------------------------------------------------------------------------- |
| 1     | Fertiliser plan, with the schedule editor  | 7b       | Each plant needs its own feeding plan, and the editor is where it is set    |
| 2     | Brand refresh                              | 7f       | Before more screens are built, so they aren't styled twice                  |
| 3     | Light needs                                | 7g       | Small, and the AI plans use it                                              |
| –     | Plant page and Log (built)                 | 7d       | Feeding, light and "Ask" all need a place on the plant page                 |
| 4     | Ask about a plant, with a photo            | 7h       | Sets up the AI service, its limits and its costs                            |
| 5     | Add a plant from a photo                   | 7i       | Reuses item 4, and fills in the fields from items 1 and 3                   |
| –     | Schedule, settings and the rest, unchanged | 8-14     | Item 4 brings a privacy notice forward; step 9 still writes the full policy |

## 1. Fertiliser plan for every plant (7b)

**Built.** "Set up feeding" on Plants does every plant at once. "Change" under Care schedule on a plant's page does one.

**Build**

- Care schedule editor: interval, months and custom tasks for each plant.
- New feeding fields: fertiliser, strength, how much mixed feed to give, and a short tip.
- Type in the label's dose once for each fertiliser, in ml (or grams) per litre. Sabza works out the rest, and Today and Log care show it: "Mix 1.25 ml into 1 litre of water. Give about 300 ml, on damp soil."
- Pot width for each plant, which gives the starting amount of mixed feed. It can be edited.
- Starting plans by plant type, from the table below. Existing plants are offered the new plan; it never replaces one without asking.
- The six-week wait after repotting stays (docs/RULES.md, rule 5).

**The plan.** One bottle covers every type: a balanced liquid houseplant fertiliser, such as 20-20-20.

| Type          | Strength      | How often     | Months                | Source                                       |
| ------------- | ------------- | ------------- | --------------------- | -------------------------------------------- |
| English ivy   | Half label    | Every 30 days | March to May, October | [Clemson][ivy]: monthly while growing        |
| Peace lily    | Quarter label | Every 49 days | March to August       | [Clemson][lily]: quarter strength, 6-8 weeks |
| Golden pothos | Half label    | Every 60 days | March to August       | [Clemson][pothos]: every other month         |
| Money tree    | Half label    | Every 30 days | March to August       | [Almanac][money]: half strength, monthly     |
| Rubber plant  | Half label    | Every 30 days | March to August       | [Clemson][rubber]: every two weeks           |

**How much to mix.** Fertiliser per litre of water = the label's houseplant dose per litre × the strength. Labels differ, so the label's figure always comes first.

| Label's dose for 1 litre | Half strength | Quarter strength (peace lily) |
| ------------------------ | ------------- | ----------------------------- |
| 2 ml                     | 1 ml          | 0.5 ml                        |
| 5 ml                     | 2.5 ml        | 1.25 ml                       |
| 10 ml                    | 5 ml          | 2.5 ml                        |

**How much mixed feed to give.** Pour slowly, stop when it starts to run out of the bottom, and empty the saucer.

| Pot width | Mixed feed, about |
| --------- | ----------------- |
| 12 cm     | 150 ml            |
| 15 cm     | 300 ml            |
| 20 cm     | 650 ml            |
| 25 cm     | 1.2 litres        |

These amounts are our estimate, about 15% of the pot's volume. A pot without a drainage hole gets half, because the extra can't run out.

Our own choices, not the sources':

- Half strength for ivy, pothos and the rubber plant. Their pages give no reduced strength; half is a cautious start.
- The rubber plant starts at 30 days. Move to 14 if it stands in bright light and is growing.
- Pothos every 60 days all season. The source gives every other month as the fix for yellow leaves, not as a general plan.
- Ivy's months. The source says to stop when growth stops in summer heat or in the cold.
- "Spring and summer" is read as March to August.

**Rules for every type:** feed only damp soil. Don't feed in winter. Wait for new growth before feeding a weak plant. Stop if a white crust or brown tips appear, because both can mean too much feed ([Clemson][general], [UConn][uconn]).

**Done when:** each plant shows its own next feeding date, product, the fertiliser to mix per litre and the amount to give, and the rules above have tests.

## 2. Brand refresh (7f)

**Goal:** Sabza looks like an aonbuilds product, stays green, moves a little, and feels glassy.

**Build:** a mock-up of Today, Plants and Log care first (phone and desktop, light and dark). Aon approves it, then DESIGN.md is updated and frozen again, then the code changes.

| Part      | Plan                                                                                                                                              |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Colour    | Sabza's greens take the place of aonbuilds navy. Lime stays the single accent. Navy and gold appear only inside the logo                          |
| Type      | Syne for headings and Manrope for text, replacing Gabarito and Figtree                                                                            |
| Shape     | aonbuilds corners, hairlines instead of shadows, Lucide icons                                                                                     |
| Glass     | Header, bottom bar, sheets, menus and the message bar                                                                                             |
| Animation | One easing. Sheets and page changes ease in. One signature moment: the drop fills when you tap "Watered". Off when the phone asks for less motion |
| Footer    | "© 2026 aonbuilds" and "Powered by aonbuilds" with the real logo file, on every page and on the welcome screens. The year updates itself          |

**Decided 2026-12-23:** Aon picked mock-up A, "Frosted" ([mock-ups](https://claude.ai/artifact/RF7ZkHpcAT9DyJzdQYa4Wp)), which keeps the guide's rule of glass only on floating parts. The logo is a placeholder until Aon supplies one. DESIGN.md has the details; built in 7f. Still to come: the real logo and app icons.

**Done when:** the approved look is on every screen, text contrast passes in both themes, and the footer never hides behind the bottom bar.

## 3. Light needs (7g)

**Built.** On a plant's page, under Light. The needs come from its type, so nothing has to be filled in; "Change" sets the light where it stands, or different needs. Needs migration `0008_light.sql`.

**Build**

- For each plant: the light it needs, what it tolerates, and what to avoid. Filled in by type and editable.
- Where it stands: the room is already a field; add the light there (low, medium, bright, direct sun).
- A quiet note when the two don't match, such as "Needs brighter light than this spot". It never becomes a daily task.

| Type          | Best                           | Tolerates               | Avoid                                    | Source            |
| ------------- | ------------------------------ | ----------------------- | ---------------------------------------- | ----------------- |
| English ivy   | Bright, no direct sun          | Low to medium, slower   | Direct sun                               | [Clemson][ivy]    |
| Peace lily    | Bright, indirect               | Low, with fewer flowers | Direct sun, which scorches the leaves    | [Clemson][lily]   |
| Golden pothos | Bright, indirect               | Low, with less colour   | Intense light                            | [Clemson][pothos] |
| Money tree    | Bright, indirect               | –                       | Direct sun, and low light (leggy growth) | [Almanac][money]  |
| Rubber plant  | Bright, ideally an east window | Low                     | –                                        | [Clemson][rubber] |

Our own choices, not the sources':

- The money tree copes with medium light. Its page only says low light makes it leggy.
- The rubber plant copes with direct sun, because its best spot is an east window. The tip warns that strong sun can scorch.
- The help for judging a spot follows the window guidance on [Clemson's light page][general].

**Done when:** every plant shows its light needs, and a mismatch shows a note.

## 4. Ask about a plant, with a photo (7h)

**Built.** "Ask" on a plant's page. Earlier questions are on the same page (on phones, under Log). Still to do: measure the real cost of a few questions, and check the answers by hand.

**Build**

- An "Ask" button on the plant page: type a question, add a photo of the symptom if useful.
- The answer uses what Sabza knows: type, pot, light, recent care and notes. It gives the likely cause, how sure it is, what to do now, and what to watch for.
- Offers, never automatic: add a one-off job, save the answer to the plant's notes, or change the schedule.
- Past questions stay on the plant page.

**Needs first**

- Aon's yes to a paid AI service, and an account for it with a monthly spending limit.
- A limit per household per month, checked on the server. Only Aon's household can use it until step 6b is done.
- The key lives in a Supabase Edge Function, never in the app or this repo. Answers are checked with Zod and shown as plain text.
- A notice before first use: the question, photo and plant details go to the AI provider.

**Cost:** roughly 5 US cents a question with a photo. This assumes Claude Opus 5.6 at $4 per million input tokens and $20 per million output, with about 6,000 tokens in and 1,500 out. Measure it before setting the limit.

**Done when:** a question with a photo gets a useful answer on a phone, the limit stops further questions politely, and tests cover a bad answer, no connection and the limit.

## 5. Add a plant from a photo (7i)

**Built.** Add plant, then "Use a photo". Needs migration `0010_new_plant.sql`, the `new-plant` Edge Function and the secret `PLANTNET_API_KEY`; without that key it works, but names go without a second check. Two requests to Claude for each plant, roughly 5 to 7 US cents together. Still to do: try real photos, and measure the real cost.

Our own choices: watering, soil, pruning and the description always come from the AI, because Sabza has no tables for them. A photo is stored only when the plant is added.

**Build**

- Add plant, then "Use a photo". Sabza suggests up to three matches and says how sure it is. Aon picks one, or types the name.
- It then drafts:
  - a description of the plant, including whether it is harmful to pets or children
  - watering: interval for summer and winter, and how dry the soil should get
  - soil mix, and when to repot
  - fertiliser: product, strength, amount, interval and months
  - pruning: when and how
  - light
- Aon checks and edits the draft. Nothing is saved until Aon approves it.
- For the five types above, Sabza uses its own tables instead of the AI's figures.

**Needs first:** items 1, 3 and 4. New fields for description and soil.

**Done when:** a photo of a known plant gives the right match and a full draft, an unclear photo asks for a better one, and the draft can't be saved without approval.

[ivy]: https://hgic.clemson.edu/factsheet/growing-english-ivy-indoors/
[lily]: https://hgic.clemson.edu/factsheet/peace-lily/
[pothos]: https://hgic.clemson.edu/factsheet/how-to-grow-pothos-indoors-epipremnum-spp-care-cultivars-and-common-problems/
[money]: https://www.almanac.com/plant/money-tree
[rubber]: https://hgic.clemson.edu/factsheet/rubber-plant/
[general]: https://hgic.clemson.edu/factsheet/indoor-plants-cleaning-fertilizing-containers-light-requirements/
[uconn]: https://homegarden.cahnr.uconn.edu/factsheets/houseplant-fertilization/
