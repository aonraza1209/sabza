# Sabza — standing rules

> Full method: the app-blueprint skill. This file is what every build session reads.

## What this is

A plant care tracker for one household: what needs care today, and a log of what was done. Web app and installable PWA on Cloudflare; app stores later. In the code, an `org` is a household.

## Stack

Expo (React Native) web target · Cloudflare Workers (static assets, `wrangler.jsonc`) · Supabase (Postgres + RLS + Edge Functions) ·
Supabase Auth · Legend State sync · packages/core (Zod + pure logic).

## Source of truth

- Product truth: PRODUCT.md
- Design: DESIGN.md (FROZEN) + design/tracker/index.html
- Status & next step: BUILD_PLAN.md → Project status
- Schema, security, API, rules, test plan: docs/
- Security how-to: docs/security.md and docs/SECURITY_TESTING.md

## Rules

- Never work on main. Branch per task: feat/, fix/, docs/, chore/, test/. Plan mode first. One step per session.
- Read only the files named in the task. Do not explore the whole repo.
- Due dates are calculated by `nextCare` in packages/core from the log. Never store or hand-type one. Dates are 'YYYY-MM-DD' strings in the household's time zone.
- Every org-owned table: id (uuid), org_id, created_at, updated_at, deleted_at, created_by (text). Soft delete only. RLS on every table.
- Screens read and change data only through `openHousehold` (docs/DATA.md).
- Accounts: docs/AUTH.md. Screens use `useSession` and `<Only when>`.
- Merging publishes: database, functions, then app (docs/PUBLISHING.md). A migration must also work with the app that is live now. Previews use the test database, never the real one.
- user ids are text (portable between Supabase Auth and Clerk).
- Named constants for thresholds; business logic in packages/core with Jest tests.
- Every feature ships with its tests (Jest / pgTAP / Playwright). Never skip or delete a test to pass CI.
- No secrets in the repo or the browser bundle. Only EXPO_PUBLIC_* (public keys) reach the client. Service-role key is Edge-Function only. Never read .env.
- Never render user or AI content as raw HTML. Validate AI output with Zod.
- Web first: no native-only APIs in v1; guard any with Platform. Mobile-first, works at phone and desktop width, light + dark.
- Done = lint + typecheck + Jest + pgTAP + Playwright/axe green + works on PR preview (phone + desktop) + Codex review addressed + merged + tick in BUILD.md.

## Factory roles (GitHub PRs are the meeting point)

- Claude Code — lead builder. Codex — reviews every PR, adds missing tests, never merges.
- Gemini — whole-repo audit once before each release. Ollama — commit/handoff/bookkeeping chores.
- Aon — approves each gate and is the only one who merges.
