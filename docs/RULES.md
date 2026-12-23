# Business rules

Implemented in `packages/core/src/care.ts` and tested in `packages/core/src/__tests__/`.

1. Next due date = last handled date + the interval for the season of that date.
2. Summer is May to October (`SUMMER_MONTHS`), winter November to April.
3. "Still wet" moves the watering check by `RECHECK_DAYS` = 2. It never counts as watering.
4. A late task is scheduled from the day it was done, so missed days don't pile up.
5. Fertiliser waits `REPOT_FEED_PAUSE_DAYS` = 42 after a repot, and falls due only in its active months (March to October).
6. After `WET_STREAK_LIMIT` = 3 "still wet" checks in a row, offer an interval `LONGER_BY_DAYS` = 3 longer. The person decides.
7. Due dates are calculated from the log, never stored. Editing or deleting an entry changes them.
8. Dates use the household's time zone (`orgs.time_zone`, default Asia/Dubai).
9. Archiving a plant stops its tasks and keeps its history. (Apply where tasks are listed.)
10. A skipped task moves to its next date but isn't recorded as care.
11. A plan can have a shorter interval until a set date (`boost`), such as weekly pest checks for a month.
