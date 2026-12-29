# Data layer

Screens use `openHousehold()` from `src/lib/data/household.ts` and never call Supabase themselves.

- **Offline first.** Every change is saved on the device at once, then sent. Unsent changes survive closing the app.
- **Retry or refuse.** No connection, an expired session and server faults are retried until they work. If the server refuses a change, it is undone and `onRefused` is called: show that to the person.
- **Database behind the app.** A column or table that isn't there yet (`isBehind`) is no refusal: the change waits on the device until the database is updated.
- **Judge by status, not wording.** Safari and Chrome describe "offline" differently, so `isTemporary` looks only at the status code.
- **Order.** A new or changed row waits until the rows it points at are on the server.
- **Conflicts.** Only changed fields are sent, so two devices can edit different fields. For the same field, the last save wins.
- **Lists** (`active_months`, and the AI's `answer`) are kept on the device as text, because the library compares and merges lists item by item. `packLists` and `unpackLists` in `sync.ts` do this; screens see normal lists.
- **Deletes** set `deleted_at`, so they reach other devices.
- **Photos** (`photos.ts`) follow the same idea: shrunk to JPEG, kept on the device, then sent to the private `plant-photos` bucket as household/plant/photo.jpg. Never overwrite one: a new photo gets a new name.
- **Sign-out** must call `clearDevice()`.
- **New device.** `waiting()` is true until the household has arrived, so a screen never says "no plants" too early.
- **Logging.** `logCare` with a task type counts towards the plant's plan for that task, so its next date moves.
- **Changing the log.** `updateEvent` sends only the fields given and hands back its Undo. Give `plantId` and `taskType` together to move an entry.
- **Asking the AI** needs a connection. `ask` calls the `ask-plant` Edge Function, which saves the answer itself; it then arrives like any other row. The id is made on the device, so trying again after a lost connection never asks, or costs, twice.
- **The household, its members and invitations** (`members.ts`, `invitations.ts`) need a connection too, and aren't kept on the device. `setTimeZone` moves every due date at once.
- **A new plant from a photo** also needs a connection. `identifyPlant` and `draftPlan` call the `new-plant` Edge Function and hand back the result; nothing is saved until `addPlant`. They use device-made ids in the same way.
- `created_at` stays empty until the server has a row. Don't fill it in.
- Adding a table: add it to `rows.ts`, `household.ts` and `storage.ts`, and raise `VERSION` there.

Uses Legend State 3 (beta, exact version pinned). Its own Supabase plugin is not used: it treats offline in Safari as a refusal and would drop the change.
