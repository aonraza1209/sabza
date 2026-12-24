# Schema

Migrations in `supabase/migrations` are the source of truth. The starter's `org` is one household.

| Table           | Holds                                                                                                                                                                                       |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| orgs            | Household name and time zone                                                                                                                                                                |
| memberships     | Who belongs, as owner or member                                                                                                                                                             |
| plants          | Name, type, pot, pot width, location, condition, drainage, light (the spot, and its own needs if changed), description, harm to children and pets, soil, pruning, photo path, archived date |
| care_plans      | One row per plant and task: summer and winter intervals, start date, active months, optional shorter interval, and the feeding plan (fertiliser, strength, amount, tip)                     |
| fertilisers     | Name and the label's dose for one litre of water, once for each product                                                                                                                     |
| plant_jobs      | One-off jobs, such as "Remove the yellow leaf"                                                                                                                                              |
| plant_questions | Questions to the AI about a plant, the checked answer, and what each cost. Only the server adds them                                                                                        |
| ai_drafts       | Requests to name a new plant or draft its plan, the checked result, and what each cost. Only the server adds them. No photo                                                                 |
| ai_access       | Which households may ask, and their monthly limit in dollars                                                                                                                                |
| care_events     | The log: what was done, on which day, with what result                                                                                                                                      |

- Every table has `id`, `created_at`, `updated_at`, `deleted_at` and `created_by`. All except `orgs` have `org_id`.
- Plans, jobs and log entries are tied to both the plant and its household, so they can't point at another household's plant.
- Rows are soft-deleted. The app has no right to hard-delete.
- Photos are in the private `plant-photos` storage bucket, named household/plant/photo.jpg. Only members can see or add them.
- Still to add: `invitations` (step 9) and `reminder_settings` (step 11).
- `care_events.logged_at` is when the person logged it. An entry made offline reaches the server later, so `created_at` can't order two entries on one day.
