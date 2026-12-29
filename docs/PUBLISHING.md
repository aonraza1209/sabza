# Publishing

Merging a pull request into `main` publishes it. GitHub does this in a fixed order (`publish` in `.github/workflows/ci.yml`), and stops at the first step that fails:

1. The checks run again on `main`.
2. New files in `supabase/migrations` are applied to the live database.
3. The server functions are published.
4. The `live` branch moves to the merged commit. Cloudflare builds and publishes the app from `live`, never from `main`.

Nobody pushes to `live` by hand.

## The real database and the test one

- **Real:** the project the live app uses. Only the `live` branch is built with it.
- **Test:** an empty project for previews, which every other branch is built with (`scripts/build-env.js`). Use made-up plants and a separate login there. If it isn't set up, a preview has no database and can't log in. It never falls back to the real one.

After each merge, `test-database` in `ci.yml` applies new migrations to the test project. Nothing waits for it. A preview of a pull request that adds a migration can therefore miss its new columns until the merge. The server functions aren't published there, so Ask and adding a plant from a photo don't work in a preview.

Supabase pauses a free project after about a week without use. Open it in Supabase and restore it when a preview can't log in.

## Rules for database updates

- An update must also work with the version of the app that is live now. Phones can run it for days. So add columns and tables, with a default or allowing null. Remove or rename something only in a later pull request, once no app uses it.
- Never change a migration that is already applied. Add a new one.
- If one was applied by hand in the SQL Editor, record it, or the next publish tries it again and stops:
  `insert into supabase_migrations.schema_migrations (version, name) values ('0012', 'invitations');`

## When publishing fails

Open the run under Actions on GitHub, and read the step with the red cross. The live app stays as it was. After fixing the cause, use "Re-run failed jobs". Repair a bad release with a new pull request instead of going back to an old version: devices that opened a version with a higher `VERSION` in `src/lib/data/storage.ts` can't open an older one.

## Set-up

**GitHub, environment `production`**, limited to the `main` branch:

| Kind     | Name                    | What                                                                                                                          |
| -------- | ----------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Secret   | `SUPABASE_ACCESS_TOKEN` | A token for this one project. Read: Project settings, Connection pooling, Production branches. Read and write: Edge Functions |
| Secret   | `SUPABASE_DB_PASSWORD`  | The database password                                                                                                         |
| Variable | `SUPABASE_PROJECT_ID`   | The project's reference, the first part of its address                                                                        |

**GitHub, environment `test`**, limited to the `main` branch: secret `TEST_DATABASE_URL`, the test project's "Session pooler" address with its password filled in.

**GitHub, rules for `main`:** changes only through a pull request, with all checks passed.

**Cloudflare, Worker `sabza`:** Settings > Build > Branch control, production branch `live`. Every other branch gets a preview. Build variables `TEST_SUPABASE_URL` and `TEST_SUPABASE_PUBLISHABLE_KEY` hold the test project's address and public key. The `EXPO_PUBLIC_*` ones hold the real project's.
