# Business rules

Implemented in `packages/core/src/care.ts` and tested in `packages/core/src/__tests__/`.

1. Next due date = last handled date + the interval for the season of that date.
2. Summer is May to October (`SUMMER_MONTHS`), winter November to April.
3. "Still wet" moves the watering check by `RECHECK_DAYS` = 2. It never counts as watering.
4. A late task is scheduled from the day it was done, so missed days don't pile up.
5. Fertiliser waits `REPOT_FEED_PAUSE_DAYS` = 42 after a repot, and falls due only in its active months (March to October).
6. After `WET_STREAK_LIMIT` = 3 "still wet" checks in a row, offer an interval `LONGER_BY_DAYS` = 3 longer. The person decides.
7. Due dates are calculated from the log, never stored. Editing or deleting an entry changes them. An entry moved to another plant or task counts towards that one's plan; deleting a job's entry opens the job again.
8. Dates use the household's time zone (`orgs.time_zone`, default Asia/Dubai).
9. Archiving a plant stops its tasks and keeps its history. (Apply where tasks are listed.)
10. A skipped task moves to its next date but isn't recorded as care.
11. A plan can have a shorter interval until a set date (`boost`), such as weekly pest checks for a month.
12. Fertiliser per litre of water = the label's dose x the plan's strength. The label's dose is kept once for each fertiliser.
13. The amount of mixed feed comes from the pot's width (`feedAmount`), about 15% of its volume, halved without a drainage hole. An amount typed on the plan wins.
14. New plants start with the feeding plan for their type (`feedingPlanFor`). Plants already here are offered it; it never applies itself.
15. Light needs come from the plant's type (`lightNeedsFor`) unless someone set its own. They are not stored until then.
16. A spot darker than the darkest or stronger than the strongest light a plant copes with shows a note on its page (`lightFit`). It never becomes a task.
17. An AI answer never changes anything by itself. It can offer a job, a new interval for a task already in the schedule, or text for the notes. An offer the app couldn't save is dropped (`readAnswer`).
18. Questions and photos of new plants stop when the month's spending (UTC), with 0.25 dollars set aside for the next one, would pass the household's limit. Deleted questions count.
19. A new plant from a photo is named by Claude and checked by Pl@ntNet. Only when both put the same species first is it chosen beforehand; otherwise the person chooses, and the draft repeats the doubt (`combineNames`).
20. A drafted plan is saved only when the person presses "Add plant". For the types with sources, feeding and light come from Sabza's tables, not from the AI (`draftFrom`).
21. A household always has an owner. The last one can't leave or become a member. What someone logged stays when they go.
22. An invitation works once, for 7 days, and makes a member. Someone with plants of their own, or who shares another household, must leave it first; an empty one is given up for them.
