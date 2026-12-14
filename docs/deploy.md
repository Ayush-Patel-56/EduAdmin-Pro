# Deploying EduAdmin Pro

## Order

**migration → API → web.** Each step tolerates the previous release still running:

- The new migrations are additive. `School.adminInviteCode` has a database default, so the *previous* API can keep creating schools between the migration and the API deploy (no "back to back" window is needed).
- The web app tolerates an API that predates a feature (for example `/auth/me` without `preferences`), but an old web build against a *newer* API is not guaranteed, so deploy the web last.

The release pipeline runs migrations (see [Deploying on Vercel](#deploying-on-vercel)), over the **direct** (non-pooled) connection. Never run `prisma migrate dev` against production.

## Deploying on Vercel

Merging a pull request into `main` puts the change on the live site. Nobody deploys by hand. The pipeline is a Go program in `tools/pipeline`; GitHub Actions only starts it and hands it secrets. The design is in `docs/superpowers/specs/2026-10-20-vercel-deployment-pipeline-design.md`.

### Projects

Two Vercel projects are built from this repo:

| Project | Root | What it is |
|---|---|---|
| `eduadmin-api` | `apps/api` | NestJS as a Vercel Function (Fluid compute), region `sin1` (Singapore, next to the Neon database), Node 24 (Vercel's Node 22 runtime refuses `require()` of an ES module, which NestJS 12's CommonJS add-ons such as `@nestjs/throttler` do). The daily-digest cron is in `apps/api/vercel.json`. |
| `eduadmin-web` | `apps/web` | The static Vite build. `apps/web/vercel.json` serves `index.html` for page URLs and rewrites `/api/*` to the API project. |

- **The browser only talks to the web address.** Login cookies are `sameSite: lax`, and `*.vercel.app` is a public suffix, so two `vercel.app` hosts would count as different sites and the cookie would never be sent. The web project forwards `/api/*` to the API, so both look like one site.
- **Vercel's own Git deploys are off** for both projects. The pipeline creates the projects through Vercel's API without linking them to a Git repository, and `git.deploymentEnabled: false` in `apps/api/vercel.json` and `apps/web/vercel.json` keeps Git deploys off even if someone links one later. Only the pipeline deploys, so a PR branch is never built with production settings. The pipeline writes the API's address into the web build; it is not in git.
- **Environment variables are written by the pipeline**, as Sensitive (write-only) values, on every release. GitHub is the single source of truth: do not edit them in the Vercel dashboard (the next release overwrites them).
- **Files stay on Cloudflare R2** (bucket `eduadmin-prod`), not Vercel Blob.

### GitHub `production` environment and secrets

All production secrets live in one GitHub Environment named `production`. Only the release and setup jobs use it, and in those jobs only the step that starts the pipeline sees the secrets (not `pnpm install` or any other step); the pipeline then hands each command only the secrets it needs. Pull request jobs get no secrets at all, because they run the PR's own code and this repository is public (its Actions logs are public too).

> **Before merging the deploy-pipeline PR**, do steps 1 to 5 below, in this order:
>
> 1. **Create the `production` environment, restricted to `main`** (steps 1 and 2). Do this first: if a release runs before the environment exists, GitHub creates an unrestricted `production` environment on the spot, which any branch could use.
> 2. **Add all the secrets** (step 3), and the optional variables `TRUST_PROXY` and `DIGEST_ENABLED` if you need them (step 4).
> 3. **Delete the repository-level copies** of those secrets, and `NEON_API_KEY` and `NEON_PROJECT_ID`, and **revoke that Neon key** in the Neon console (step 5).
>
> Then merge. **The first merge is the first release**: the release creates the two Vercel projects, their domains and the API's environment itself, so there is nothing to run beforehand. **Setup Vercel** is for later, when a secret or variable changes, and GitHub only lets you start it once `setup.yml` is on `main`, that is, after this merge.
>
> The first release prints `DROP`/`RENAME` warnings for old migrations: the production database is empty, so every migration is pending, including ones that dropped or renamed things long ago. That is expected; on later releases a warning means a new migration needs a second look.

1. In GitHub open the repository's **Settings → Environments → New environment**, and name it `production`.
2. Under **Deployment branches and tags** choose **Selected branches and tags** and add `main`. A job on any other branch can then never read these secrets.
3. Under **Environment secrets** add each of these:

   | Secret | Value |
   |---|---|
   | `VERCEL_TOKEN` | A token from Vercel (Account Settings → Tokens), scoped to your team. |
   | `VERCEL_ORG_ID` | The team ID from Vercel (Settings → General). On a Hobby account this is your personal team's ID. |
   | `PROD_DATABASE_URL` | The Neon **pooled** connection string for `eduadmin-prod`. The running API uses it. |
   | `PROD_DIRECT_URL` | The Neon **direct** (non-pooled) connection string. Only migrations use it. |
   | `PROD_SMTP_USER` | The Gmail address that sends mail. |
   | `PROD_SMTP_PASS` | A Gmail app password made for production. |
   | `PROD_MAIL_FROM` | The From header, e.g. `EduAdmin Pro <you@gmail.com>`. |
   | `PROD_R2_ACCOUNT_ID`, `PROD_R2_ACCESS_KEY_ID`, `PROD_R2_SECRET_ACCESS_KEY`, `PROD_R2_BUCKET` | From the R2 API token for `eduadmin-prod` (Object Read & Write on that bucket only). |
   | `CRON_SECRET` | A long random string, e.g. the output of `openssl rand -hex 32`. Vercel Cron sends it as a bearer token, and the digest endpoint refuses requests without it. **Required in production, at least 32 characters**: the API refuses to start without it, because without the cron the daily clean-up of sessions and codes would stop unnoticed. |

4. Optional: under **Environment variables** (not secrets) add:
   - `TRUST_PROXY` to override the number of proxy hops. Leave it unset for the default of `1` (see [TRUST_PROXY](#trust_proxy)).
   - `DIGEST_ENABLED` set to `false` to stop the daily digest emails (only `true` or `false` is accepted; unset means `true`). Pruning old rows goes on.
5. **Delete the old secrets.** Remove any repository-level copies of the secrets above (Settings → Secrets and variables → Actions), so only the `production` environment holds them. Delete **`NEON_API_KEY`** and **`NEON_PROJECT_ID`** there too: they were only for per-PR previews, which are not used. That Neon key can reach every Neon project, so also **revoke it in the Neon console** (Account settings → API keys). Deleting it in GitHub does not disable it.
6. Merge. The first release sets everything up (see the box above).
7. Later, after you change a secret or variable, run **Actions → Setup Vercel → Run workflow**. It creates or updates both Vercel projects (root directory, framework, Node 24) and writes the API's environment, and is safe to run again. It prints the project names and the web address, never a value. Vercel applies environment changes only to new deployments, so the live API keeps the old values until the next release: merge the next change, or re-run the latest **Release** run (Actions → Release → the latest run → **Re-run all jobs**). A release writes the environment itself too, so the re-run alone is enough.
8. **Protect `main`** (Settings → Rules → Rulesets, or Branches): a push to `main` releases with the production secrets, so require a pull request with 1 approval, the `Typecheck, lint, test, build` and `API e2e (Postgres)` checks and review from code owners (`.github/CODEOWNERS` covers the workflows and the pipeline), and block force-pushes and deletion. On the `production` environment, add yourself as a required reviewer.

### What a PR runs, and what a merge runs

- **A pull request** (`.github/workflows/pr.yml`) runs two jobs with a read-only token and no secrets: `check` (typecheck, lint, unit tests, build, and `go vet`, `gofmt` and `go test` for the pipeline) and `e2e` (a throwaway Postgres 17 service: every migration from empty, the API e2e tests, and a check that the migrations match `schema.prisma`). Nothing is deployed. Fork and Dependabot PRs behave the same.
- **A merge to `main`** (`.github/workflows/release.yml`) runs `check` and `e2e` again on the merged commit, then the `release` job (environment `production`, one release at a time, never cancelled part-way):
  1. Refuses to continue if either project is still rolled back from an earlier release (see below).
  2. Warns about `DROP` or `RENAME` in a new migration.
  3. Runs `prisma migrate deploy` over `PROD_DIRECT_URL`. The old deployment keeps serving meanwhile. If it fails, nothing is deployed.
  4. Writes the API's environment, then deploys the API, then the web. After each deploy it confirms the project's production domain now points at the new deployment; if not ("deployed but not live": the project is rolled back or the alias was not assigned), it stops and rolls back what moved.
  5. Runs read-only smoke tests against the live site: the app shell and its assets, the SPA fallback, `/api/health` through the rewrite, `/api/auth/me` answering 401 without a cookie, security headers, CORS refusing an unknown origin, the client address the API sees (`TRUST_PROXY`), and the digest endpoint answering 401 without the secret. They create no data.
  6. If the web deploy, the live check or the smoke tests fail, rolls back the projects it deployed and fails the run.
- **Dependabot** (`.github/dependabot.yml`) opens weekly PRs for GitHub Actions, the Go module and npm packages. Actions are pinned to full commit SHAs, so a moved tag cannot change what runs.

### Expand/contract rule

The database is not rolled back, and the previous deployment keeps running during a migration and after a rollback. So **a release only adds**: new tables, nullable or defaulted columns, new indexes. A drop or rename ships one release later, after no deployed code uses the old name. The pipeline warns when a new migration contains `DROP` or `RENAME`; treat the warning as a question: has the previous release stopped using this?

### Rollback and clearing it

If the web deploy, the live check or the smoke tests fail (or the run is cancelled while releasing), the pipeline rolls back the projects it deployed to the production deployments that were live before, and says so in the run. The database stays as migrated, which the rule above makes safe.

A rolled-back project **stays on the old deployment, and new deployments do not go live, until you clear the rolled-back state**. Once the problem is fixed, clear it for each rolled-back project by **promoting the deployment that is serving now** (the one it was rolled back to). That keeps the good code live:

- run `vercel promote <deployment>` with the deployment the failed run names (it prints the exact command for each project), or
- in Vercel open the project (`eduadmin-api`, `eduadmin-web`) → **Deployments**, open the current production deployment, and choose **Promote**.

Then merge the fix. A release refuses to start while a project is still rolled back, with a message saying so.

Use **Undo Rollback** only if the rollback was a false alarm (the release was actually fine): it clears the state by putting the failed release back live.

To roll back by hand later, use **Instant Rollback** in the Vercel dashboard (on Hobby, only to the previous production deployment).

### First admin

The production database starts empty, so after the first successful release nobody can sign up yet. Create the first invite code **on your own computer**, against `PROD_DIRECT_URL` from your password manager. No CI job creates or prints invite codes, because Actions logs are public.

```bash
# Git Bash / macOS / Linux
DATABASE_URL='<PROD_DIRECT_URL>' pnpm --filter api invite:create -- "Ayush" --max-uses 1 --days 1
```

```powershell
# PowerShell
$env:DATABASE_URL = '<PROD_DIRECT_URL>'
pnpm --filter api invite:create -- "Ayush" --max-uses 1 --days 1
Remove-Item Env:DATABASE_URL
```

The code appears only in your terminal. Sign up with it at the live site; it is used up after one signup and expires after a day.

### R2 CORS with the production web origin

Once the production web address exists (the first release prints it as `web origin`, and it is the `eduadmin-web` domain in Vercel), add it to the bucket's CORS rule so the browser can upload and show files. The rule is in [File storage](#file-storage-cloudflare-r2): put `https://<your web origin>` in `AllowedOrigins`, with `PUT` and `GET`. If the web address ever changes (a custom domain), change this rule and `WEB_ORIGIN` together; the next release writes `WEB_ORIGIN`.

### TRUST_PROXY

`TRUST_PROXY` is the number of proxies the API trusts when it reads the caller's address from `X-Forwarded-For`. Too low and every user shares one address (per-user rate limits break); too high and a forged header is believed. The default is `1`. The smoke test checks it on every release: it calls `/api/health/ip` twice, with different forged `X-Forwarded-For` values, each time both through the web address and on the API's own address. All four answers must be the same public address that is neither forged value. The direct call is the control: if the API saw the web edge's address behind the rewrite (public and stable, but the same for every user), the two would differ. The check never prints an address. If it fails, the release is rolled back; set the `TRUST_PROXY` variable in the `production` environment to the right count, clear the rollback (see above), and merge again (the release writes the new value).

### Hobby limits and what changes on Pro

| | Hobby (now) | Pro (later) |
|---|---|---|
| Terms | Personal, **non-commercial** use only | Required before schools pay |
| Digest cron | Three daily entries (14:00, 15:00, 16:00 UTC); each fires somewhere within its hour | One entry every 10 minutes from 19:00 IST, on the minute |
| Rollback | Only to the immediately previous production deployment | Any earlier production deployment |
| Function region | One region (`sin1`), which is all we need | Same |

- **On Hobby the daily digest goes out between about 19:30 and 22:30 IST.** The last cron entry runs at 16:00 UTC (21:30 IST), so a `DIGEST_HOUR_IST` later than 21 would never send. The pipeline sets it to 19.
- **Retries are thin on Hobby.** With only three digest runs a day, a failed send and the "stop after 5 failed sends in a row" rule get at most three chances. If the third run hits the mail quota, the digests still unsent wait until tomorrow. On Pro the 10-minute schedule removes this: a run that stops early is followed by another ten minutes later.
- **The cron has the function's default time limit.** `apps/api/vercel.json` sets no `maxDuration`, so the digest run gets Vercel's default for a function with Fluid compute (on by default): 300 seconds (5 minutes) on Hobby, which is also the Hobby maximum (checked against [Vercel's docs](https://vercel.com/docs/functions/configuring-functions/duration) on 2026-10-21). A run that is cut off leaves its unsent digests to the next run. After the first real digest run, look at its duration in the Vercel logs (project `eduadmin-api` → Logs, filter on `/api/internal/cron/digest`) and check that it is well under that limit.
- On Pro, change `apps/api/vercel.json` to one entry, `*/10 13-18 * * *` (UTC). Nothing else changes.

## Feature controls (`20261212090000_school_features`)

- A school's owner turns optional tools on or off from **Academic Planning → Schools → Features**. Other admins can see the settings but can't change them.
  - The optional tools: Curriculum, Recruitment, Student Reports, Daily Reports, Student Ratings, Fee Management, Tests & Question Bank, Attendance, Feedback, Counseling, PTM Notes, Meetings, and Study Material & Assignments.
  - Always on: Dashboard, Academic Planning, Students, Teacher Portal, Calendar and Announcements.
- What happens when a tool is turned off:
  - Its pages leave the admin and teacher sidebars, and a direct link says it's turned off.
  - The API refuses its routes with `403 FEATURE_DISABLED`. Those controllers are marked `@RequiresFeature`, and one global interceptor enforces it.
  - Recruitment drops the school from every list, and the school's student feedback links stop working.
  - Nothing is deleted. Turning the tool back on brings everything back.
- The migration only adds the `SchoolFeature` enum and `School.disabledFeatures`, which defaults to an empty list. It runs in a transaction with `lock_timeout = 10s`.
  - Every existing school keeps every tool, so there is nothing to check before deploying.
  - Order as usual: migration → API → web. The previous API never reads the column, so it keeps working, and rolling the API back is safe. Tools turned off in the meantime are enforced again once the new API is back.

## Passwords (`20261101090000_password_reset`)

A new table only (`PasswordResetToken`), in a transaction with `lock_timeout = 10s`, so there is nothing to check before deploying.

- **Forgot password** (`/forgot-password`): the account's email gets a 6-digit code (stored hashed, 15 minutes, 5 tries counted atomically, one code a minute). The code and a new password set it, sign the account out everywhere, mark the email verified (the code proves the inbox) and lift any sign-in lock on the account. Asking for a code answers the same whether or not the email has an account.
- **Change password** (Account Preferences → Security): needs the current password and signs out the other devices.
- **Sign out other devices** (same place): ends every session but the current one.
- Every reset or change emails the owner that their password changed, so one they didn't make is noticed. The daily clean-up deletes reset codes a day after they expire.

## Announcements (`20261210090000_announcements`)

- Admins post announcements from **Announcements** (sidebar, or the dashboard's *Manage All*); teachers read them from their own **Announcements** page and dashboard card. Each has the day it is about, a type (General, Holiday, Meeting, Exam, Event, Academic, Urgent, or a custom type the admin names), a title, the message and an optional PDF or JPG/PNG/WebP image up to 10 MB (stored in R2 like study material).
- The migration only adds: four types to `AnnouncementCategory`, `ANNOUNCEMENT_ATTACHMENT` to `FilePurpose`, and `date`, `customCategory`, `fileId`, `updatedAt` on `Announcement`. Existing announcements (the "Welcome to …" ones) get the day they were created, in India time, as their date. Order as usual: migration → API → web.
- `date` defaults to today in India, so the previous API, which sends no date, can still create schools (their welcome announcement) while the migration is in and the new API isn't live yet.
- **Rolling back the API is safe only until someone posts a Holiday, Meeting, Exam or Custom announcement.** The previous API's Prisma client doesn't know those types, so from then on its dashboards return 500 for that school. After that point, roll forward with a fix instead of rolling back.
- **Before deploying, run this check on production (read only); it must return 0.** The migration adds two checks, and the title one fails the whole migration if any existing title is blank or over 200 characters. That would leave a failed migration record, to be cleared with `prisma migrate resolve --rolled-back 20261210090000_announcements`.

  ```sql
  SELECT count(*) FROM "Announcement" WHERE char_length(btrim("title")) NOT BETWEEN 1 AND 200;
  ```

## Email verification for every account (no migration)

- Every account, admin or teacher, must verify its email before it can sign in, in every environment. Admins used to skip this outside production unless `REQUIRE_EMAIL_VERIFICATION=true`; that setting is no longer read and can be removed from Vercel and `.env` files.
- Every signed-in request also checks that the account is verified. A session that belongs to an unverified account gets a 401 (`EMAIL_NOT_VERIFIED`), which sends the user to sign in, then to the code step.
- Production already required verification at sign-in, so nothing changes there for anyone who could sign in. To see how many accounts would still have to verify, run this on production (read only):

  ```sql
  SELECT "accountType", count(*) FROM "User" WHERE "emailVerified" = false GROUP BY 1;
  ```

  Each of those people can verify from **Verify email** on the sign-in page (it sends a new code), or reset their password, which also verifies the email.

## Negative marks (`20261120090000_student_mark_negative`)

Only widens a check, in a transaction with `lock_timeout = 10s`: `StudentMark_marks_check` now allows marks from minus the paper's total up to the total (it was 0 up to the total). Every existing row already passes, so there is nothing to check before deploying.

- **Import student report** and **Generate / Edit Progress Report** accept a negative "Marks" (negative marking), with the typed `-` or the Unicode `−`, down to minus Max Marks; below that the row is refused with the reason. Max Marks still has to be more than 0, and attendance 0 to 100.
- A negative score reads as a negative percentage and grade F everywhere; the progress bars and the trend chart stop at 0.
- **Rolling back** to the old check needs every negative mark gone first: `SELECT count(*) FROM "StudentMark" WHERE "marks" < 0;` must be 0.

## Security hardening (October 2026)

No migration. What changes for people and for deploying:

- **Verifying an email needs the password too.** The 6-digit code proves the inbox; the password proves it's the person who signed up, so someone who signs up first with another person's email can't end up owning that account. A new signup on an email that was never verified replaces the pending account.
- **Sign-in limits.** On top of the per-address limit, an account takes 10 sign-in attempts from one address and 100 from all addresses together in 15 minutes (counted before the password check, keyed by hashes of the email and address); a successful sign-in clears its address's count. Knowing someone's email isn't enough to lock them out everywhere. Verification codes allow 5 tries, counted atomically, and signing up again on a pending email waits out the 60-second resend cooldown.
- **`WEB_ORIGIN`** may now list several origins separated by commas (e.g. the vercel.app address and a custom domain while you move); each is reduced to its exact origin, and a malformed value stops the API at boot. The release pipeline still writes it from the web address it deploys.
- **Members.** On each school's card, *Members* lists admins and teachers. Admins remove teachers; the owner removes admins. Removed people lose access at once and can't rejoin with the invite code until someone chooses *Allow to rejoin*. A teacher who rejoins with an inactive profile gets it back without their old batches and programs.
- **Teachers** see only the students of the programs and batches assigned to them (a teacher with batches but no programs no longer sees the whole school, and can't write counselling notes about other students); with neither they see no students. Teachers search students by name and roll number only. **Check before merging:** a teacher who relied on seeing everyone needs the right programs assigned in the Teacher Portal.
- **Requests.** The API refuses state-changing requests that a browser marks as coming from another site (403), and every API answer is `Cache-Control: no-store`.
- **Clean-up.** The daily cron also deletes ended sessions, verification codes a day past expiry and month-old digest records. `CRON_SECRET` is now required (see above): **check that the production secret is at least 32 characters before merging**. If it's shorter, the release stops at its first step, before migrating or deploying anything.
- **Web headers** (`apps/web/vercel.json`): Content-Security-Policy, no framing, nosniff, `Referrer-Policy: same-origin`, Permissions-Policy, HSTS. If a feature ever needs another origin (a CDN, analytics, an embed), add it to the CSP there. The release smoke test checks the CSP and `robots.txt` are served.
- **Search engines.** `/privacy` and `/terms` are public, `robots.txt` and `sitemap.xml` list only the public pages, and the portals, sign-in screens and `/feedback/` student links are `noindex`. The canonical address is `https://eduadmin-web.vercel.app`; **when you move to a custom domain**, change it in `apps/web/src/features/legal/constants.ts`, `apps/web/public/robots.txt`, `apps/web/public/sitemap.xml` and the `og:url` in `apps/web/index.html`, then submit the sitemap in Google Search Console.
- **Legal pages.** The Privacy Policy and Terms name no legal entity yet; add the operator's legal name and address before signing contracts with schools, and have a lawyer review both.

## Before the invite-code migration (`20261011210000_admin_invite_and_email_index`)

The migration adds a unique index on `lower("email")`. It fails if two accounts already differ only by letter case, so check first:

```sql
SELECT lower(email), count(*) FROM "User" GROUP BY 1 HAVING count(*) > 1;
```

No rows means it is safe. If rows come back, merge or rename those accounts first.

The index is created with raw SQL because `schema.prisma` can't express expression indexes. Prisma leaves it alone: replaying every migration into an empty database and diffing it against `schema.prisma` reports no changes, so the next `prisma migrate dev` will not try to drop it.

## Before the unique-names migration (`20261012010000_unique_names_and_chapters`)

The migration adds three unique expression indexes: one syllabus chapter title per batch + subject, one program name per school and one batch name per program (any letter case). Each fails if duplicates already exist, so check first:

```sql
SELECT "batchId", "subject", lower("title"), count(*) FROM "SyllabusItem" GROUP BY 1, 2, 3 HAVING count(*) > 1;
SELECT "schoolId", lower("name"), count(*) FROM "Program" GROUP BY 1, 2 HAVING count(*) > 1;
SELECT "programId", lower("name"), count(*) FROM "Batch" GROUP BY 1, 2 HAVING count(*) > 1;
```

No rows means it is safe. If rows come back, rename or delete the extras first (the app can do it: edit or delete the chapter, program or batch).

**If it failed anyway:** this migration is not wrapped in a transaction, so the indexes created before the failing one stay behind and a plain re-run fails with "already exists". Recover with:

```sql
DROP INDEX IF EXISTS "SyllabusItem_batchId_subject_lower_title_key";
DROP INDEX IF EXISTS "Program_schoolId_lower_name_key";
DROP INDEX IF EXISTS "Batch_programId_lower_name_key";
```

then fix the duplicates the error names, and:

```bash
pnpm --filter api exec prisma migrate resolve --rolled-back 20261012010000_unique_names_and_chapters
pnpm --filter api exec prisma migrate deploy
```

After it is applied, two people creating the same program, batch or chapter at the same moment get a 409 ("already exists"), never a 500. A syllabus import that loses such a race reports the affected rows as skipped instead of counting them as created.

## Before the curriculum-names migration (`20261012030000_curriculum_unique_names`)

The migration adds two unique expression indexes (one concept name per chapter, one chapter per subject + name + board + class + program, any letter case). It fails if duplicates already exist, so check first:

```sql
SELECT "chapterId", lower("name"), count(*) FROM "CurriculumConcept" GROUP BY 1, 2 HAVING count(*) > 1;
SELECT "schoolId", "subject", lower("name"), coalesce("board", ''), coalesce("classLevel", ''), coalesce("programId", ''), count(*)
  FROM "CurriculumChapter" GROUP BY 1, 2, 3, 4, 5, 6 HAVING count(*) > 1;
```

No rows means it is safe. If rows come back, rename or delete the extras first. Like the email index, these are raw SQL and Prisma leaves them alone.

**If it failed anyway:** the file is not wrapped in a transaction, so the first index may already exist and a plain re-run fails with "already exists". Recover with:

```sql
DROP INDEX IF EXISTS "CurriculumConcept_chapterId_lower_name_key";
DROP INDEX IF EXISTS "CurriculumChapter_natural_key";
```

then remove the duplicates the queries above list, and:

```bash
pnpm --filter api exec prisma migrate resolve --rolled-back 20261012030000_curriculum_unique_names
pnpm --filter api exec prisma migrate deploy
```

With the chapter index in place, removing a program (Delete on the Programs tab, or leaving it out in Edit School) keeps its chapters without a program. If that would duplicate a chapter that already has no program (same subject, name, board and class), the API answers 409 and names the chapters; rename or delete one copy in Curriculum, then remove the program.

Migration folders must sort in the order they were created: use timestamps later than the newest folder in `apps/api/prisma/migrations`.

## Recruitment migrations (`20261012040000_recruitment`, `20261012050000_recruitment_hardening`)

- `20261012040000_recruitment` was renamed from `20261011200000_recruitment` so migration folders sort in the order they were created. A database that already applied it under the old name needs the record renamed once (the file's content, and so its checksum, is unchanged):

  ```sql
  UPDATE "_prisma_migrations" SET migration_name = '20261012040000_recruitment' WHERE migration_name = '20261011200000_recruitment';
  ```

  A database that has not applied it yet needs nothing.
- The hardening migration turns the recruitment tables' timestamps into `timestamptz` (existing values are read as UTC), adds `Candidate.facultyId` and adds a unique index on `TeacherAppraisal (facultyId, period, academicYear)`. The index fails if duplicates exist, so check first:

  ```sql
  SELECT "facultyId", "period", "academicYear", count(*) FROM "TeacherAppraisal" GROUP BY 1, 2, 3 HAVING count(*) > 1;
  ```

  **Run this on production before `migrate deploy`, and expect no rows.** The file is already applied on the dev branch, so it is left unchanged (editing an applied migration changes its checksum, and `prisma migrate dev` then insists on resetting that database). It is not wrapped in a transaction: with duplicates present, the timestamp conversion, `Candidate.facultyId` and its index apply, and only the appraisal index fails.
- **If it failed on the appraisal index anyway, don't `migrate resolve --rolled-back` and re-run it.** The re-run fails on `facultyId`, and converting an already converted column again shifts every value by the session's UTC offset. Finish it instead:

  ```bash
  # remove the duplicate appraisals the query above lists, then:
  psql "$DIRECT_URL" -v ON_ERROR_STOP=1 -1 <<'SQL'
  CREATE UNIQUE INDEX "TeacherAppraisal_facultyId_period_academicYear_key" ON "TeacherAppraisal"("facultyId", "period", "academicYear");
  ALTER TABLE "Candidate" ADD CONSTRAINT "Candidate_facultyId_fkey" FOREIGN KEY ("facultyId") REFERENCES "Faculty"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  SQL
  pnpm --filter api exec prisma migrate resolve --applied 20261012050000_recruitment_hardening
  pnpm --filter api exec prisma migrate deploy
  ```

  If it failed anywhere else (a lost connection, a lock), check which of its statements took effect and run only the remaining ones the same way before `resolve --applied`.
- The timestamp conversion rewrites each recruitment table under an `ACCESS EXCLUSIVE` lock (reads and writes on it wait until it finishes). The tables are tiny now, but `RecruitmentAuditLog` only ever grows: plan any future type change on it for a quiet moment.

- The audit table's trigger rejects `UPDATE`, `DELETE` and `TRUNCATE` from the application, which protects against bugs. It is not protection against the database owner, who can disable a trigger; use a separate, limited database role for the API if you need that. Audit rows keep names, phone numbers and salaries for as long as the table exists: plan for that when handling data-erasure requests.

## Students (`20261013090000_students`)

New tables only (students, guardians, batch history, uploaded-file metadata), wrapped in a transaction, so there is nothing to check before deploying.

## Students hardening (`20261013100000_students_hardening`)

One transaction: a unique index on `Student.photoFileId` (a photo belongs to one student), batch history that keeps the batch and program names and survives deleting the batch (`StudentEnrollment.batchId` becomes nullable, `ON DELETE SET NULL`), and roll numbers stored upper-cased. The unique indexes fail if duplicates already exist, so check first and expect no rows:

```sql
SELECT "photoFileId", count(*) FROM "Student" WHERE "photoFileId" IS NOT NULL GROUP BY 1 HAVING count(*) > 1;
SELECT "batchId", upper("rollNumber"), count(*) FROM "Student"
WHERE "batchId" IS NOT NULL AND "rollNumber" IS NOT NULL GROUP BY 1, 2 HAVING count(*) > 1;
```

If either returns rows, fix those students (another photo, another roll number) and run the check again. A failed run rolls back completely, so after fixing the data, `prisma migrate resolve --rolled-back 20261013100000_students_hardening` and `migrate deploy` again.

## Teacher portal (`20261013150000_teacher_portal`)

New tables (study material, assignments with staff-recorded submissions, counseling sessions), new nullable or defaulted faculty columns (designation, primary subject and stream, uploaded photo) and four new upload kinds. Wrapped in a transaction; nothing to check before deploying. Adding enum values inside a transaction needs PostgreSQL 12 or later (Neon runs 16+).

Study material accepts PDF, DOCX, ZIP and MP4 up to 50 MB; question sheets and submitted work accept PDF, DOCX and images up to 10 MB. With R2, the bucket's CORS rule below covers these uploads too.

## Teacher portal hardening (`20261013160000_teacher_portal_hardening`)

One transaction: unique indexes so an uploaded file belongs to one record (`Faculty.photoFileId`, `StudyMaterial.fileId`, `Assignment.questionFileId`, `AssignmentSubmission.fileId`). The API already checks this before attaching a file; the indexes decide when two requests race past that check (the loser gets a 409). They fail if duplicates exist, so check first and expect no rows:

```sql
SELECT "photoFileId", count(*) FROM "Faculty" WHERE "photoFileId" IS NOT NULL GROUP BY 1 HAVING count(*) > 1;
SELECT "fileId", count(*) FROM "StudyMaterial" GROUP BY 1 HAVING count(*) > 1;
SELECT "questionFileId", count(*) FROM "Assignment" WHERE "questionFileId" IS NOT NULL GROUP BY 1 HAVING count(*) > 1;
SELECT "fileId", count(*) FROM "AssignmentSubmission" WHERE "fileId" IS NOT NULL GROUP BY 1 HAVING count(*) > 1;
```

## Schedule and attendance (`20261014090000_schedule_attendance`)

New tables only (weekly slots, special classes, class occurrences and attendance records), wrapped in a transaction, so there is nothing to check before deploying. CHECK constraints keep the weekday (0–6), times (minutes after midnight, end after start) and effective periods valid.

Attendance is kept as a record: a slot or special class with attendance can't be deleted (end it or mark it inactive), a batch with attendance can't be deleted (set its end date), and a student with attendance can't be deleted (set them Inactive or Transferred). `20261014120000_attendance_keeps_students` makes the student foreign key NO ACTION to back that up; nothing to check before deploying it. Clear All Data removes schedules and attendance with the rest of the academic data.

## Fee Management (`20261014150000_fees`)

New tables only (fee structures, student dues, payments, receipt counters), wrapped in a transaction, so there is nothing to check before deploying. Money is stored as whole paise (integers). CHECK constraints keep amounts non-negative, keep each due's net payable equal to amount − discount + late fee, and require a reason for a status override and for a voided payment. Unique indexes keep fee names (any letter case) and receipt numbers unique per school, and a live transaction reference can't be recorded twice.

Fee records are kept: a payment is voided (with who, when and why), never deleted; a due with payment history, a fee structure with dues, and a student with dues can't be deleted. A program or batch that a fee structure is scoped to can't be deleted until the fee is moved. Clear All Data removes all fee data with the rest of the academic data.

`20261014160000_fees_paid_check` adds a CHECK that a due's paid total never exceeds its net payable (the API already refuses it under a lock). Before deploying, expect no rows from `SELECT "id" FROM "FeeDue" WHERE "paidPaise" > "netPaise";`.

## Meetings (`20261014180000_meetings`)

New tables only (meetings and their agenda items), wrapped in a transaction, so there is nothing to check before deploying. CHECK constraints keep the meeting time valid and the next meeting date on or after the meeting. Deleting a meeting deletes its agenda items; Clear All Data removes meetings.

## Academic Calendar (`20261014200000_calendar_events`)

A new table only (calendar events), wrapped in a transaction, so there is nothing to check before deploying. CHECK constraints keep each event's end on or after its start, allow Repeat Until only for repeating events, and stop a repeating event from overlapping its own next repeat (daily: one day; weekly: under 7 days; monthly: under 28 days). Repeats are expanded when read, so nothing is generated ahead of time. An event scoped to a program or batch is deleted with it (the delete confirmations say how many); Clear All Data removes events.

`20261014210000_calendar_batch_scope` makes a batch event store only its batch: its program is read through the batch, so moving a batch to another program takes its events along, and deleting the old program can't delete them. It clears `programId` on existing batch events and adds a CHECK that an event has a program or a batch, not both. Nothing to check before deploying.

## Enrollment end dates (`20261014220000_enrollment_end_check`)

Promotion used to end the open enrollment of a student leaving a class batch on the year boundary, even when they had joined the batch after it, so the history read e.g. "2026-10-13 → 2026-04-01". Promotion now ends it on `GREATEST(enrolledOn, boundary)`. This migration repairs existing rows the same way (their end becomes their start date) and adds a CHECK that an enrollment never ends before it begins. It runs in one transaction.

Before deploying, see which rows it will repair (it's fine if there are some; nothing else is changed):

```sql
SELECT "id", "studentId", "batchName", "enrolledOn", "endedOn" FROM "StudentEnrollment" WHERE "endedOn" < "enrolledOn";
```

## Timestamps become `timestamptz` (`20261014230000_timestamptz`)

This finishes the conversion to `timestamptz` and adds the UTC session guard. Every module added since recruitment (students and files, the teacher portal, schedule and attendance, fees, meetings, calendar) already declares its instants as `timestamptz(3)`: 51 columns, which already rely on a UTC session. This migration converts the remaining 28 `timestamp without time zone` columns (users, sessions, schools, programs, batches, faculty, syllabus, curriculum, ...) to `timestamptz(3)`. Calendar dates (`@db.Date`: MOU dates, joining date, batch start/end, ...) are untouched. Existing values are read as UTC explicitly (`USING ... AT TIME ZONE 'UTC'`), so nothing shifts whatever the session time zone of the migration.

- **Why a UTC session matters.** Prisma's pg adapter sends `DateTime` values as UTC wall-clock text without an offset and reads `timestamptz` values back assuming they are UTC. In an Asia/Kolkata session it would store `10:00Z` as `04:30Z`: the app wouldn't notice, because it reads its own values back the same way, but SQL, BI tools and exports would. That is already true today for the 51 `timestamptz` columns on `main`; after this migration it holds for all of them, and the startup guard below makes a wrong setting fail loudly instead of shifting data quietly.
- **Before deploying, check the time zone on dev and prod, over both the pooled (`DATABASE_URL`) and direct (`DIRECT_URL`) connections:**

  ```sql
  SHOW timezone;  -- must be UTC, GMT or Etc/UTC (Neon's default is GMT)
  ```

  If it isn't, set it **on the database or on the API's role**, never per session (a pooled connection doesn't keep session settings), then reconnect:

  ```sql
  ALTER DATABASE <db> SET timezone TO 'UTC';   -- or: ALTER ROLE <api user> SET timezone TO 'UTC';
  ```

- **Startup guard:** the API checks the time zone of its connection once, at startup, and refuses to boot if it isn't UTC. It does not check every pooled connection or later sessions, so it catches a database or role that is set wrong, but not a client that changes `timezone` on its own connection. Keep the setting on the database or role, as above, and nobody's session needs to set it.
- **Locking:** each table is rewritten once under an `ACCESS EXCLUSIVE` lock (reads and writes on it wait). The tables are small, so this takes well under a second today. The migration sets `lock_timeout = 10s`: if a long-running query holds a table, it fails instead of queueing every request behind it.
- **If it fails** (e.g. lock timeout), it is wrapped in `BEGIN; ... COMMIT;`, so nothing was converted. Mark it rolled back and deploy again:

  ```bash
  pnpm --filter api exec prisma migrate resolve --rolled-back 20261014230000_timestamptz
  pnpm --filter api exec prisma migrate deploy
  ```

- The previous API release keeps working against the converted tables (verified on a UTC session), so the usual order applies: migration → API → web. Roll back the API alone if needed: the previous release works with either column type.
- Verify afterwards (expect 0):

  ```sql
  SELECT count(*) FROM information_schema.columns
  WHERE table_schema = 'public' AND data_type = 'timestamp without time zone' AND table_name <> '_prisma_migrations';
  ```

## Daily reports (`20261018090000_daily_reports`)

A new table only (teachers' daily class reports), wrapped in a transaction, so there is nothing to check before deploying.

- **On Time or Late.** A report is On Time only when it is first submitted on the day it is about, in India (IST). One submitted the next day or later, or for an earlier day, is Late; a day still to come is refused. The API works this out, and a CHECK constraint holds `late` to the same rule against `submittedAt`. Editing a report keeps its status (it was submitted when it was); moving it to another day makes it a report for that day, submitted at that moment.
- **One per class.** A unique index allows one report per teacher, batch, subject (any letter case) and day, so a double submit is a 409 and the first report can be edited instead.
- **Kept as records.** A batch with daily reports can't be deleted (set an end date instead; the batch delete confirmation says so). A report keeps its teacher's name if the faculty profile is deleted later. Clear All Data removes daily reports with the rest of the academic data.
- **`20261019120000_daily_report_flags`** adds admin flags (who, when, an optional reason; a CHECK keeps them together) and `editedAt`, the teacher's last content change, so flagging doesn't show a report as Edited. Existing reports get `editedAt` from the rule used until now (saved again over a minute after first submission). New columns only, with `lock_timeout = 10s`; nothing to check first.

## Feedback (`20261018120000_feedback`)

New enums and a new table only (feedback between management and faculty), wrapped in a transaction, so there is nothing to check before deploying.

- **Both ways.** Teachers send feedback to management; admins send to one teacher or to all faculty. CHECK constraints keep the rating at 1-5, the content non-blank, and the direction consistent: Teacher -> Management has no target, and Management -> Teacher goes to all faculty or to one named teacher.
- **Review workflow.** Admins move every entry Submitted -> Reviewed -> Actioned, or Dismissed (archived), recording who and when; a CHECK ties that record to the status. Dismissed feedback no longer shows to teachers.
- **Kept as records.** An entry keeps the sender's and the target teacher's names, so it still reads right if a faculty profile is deleted later. Clear All Data removes feedback with the rest of the school's data.
- **Bulk upload.** A sheet's teacher sender must match a faculty member, and a teacher target an active one (name, email or employee ID).
- **`20261018130000_feedback_import_key`** keys each imported row by its cells as written (a hash, unique per school through a partial unique index), so the same sheet uploaded again (by another admin, on another day, or twice at once) never stores a row twice; any imported rows from before get a key of their own. It also records the id of the admin who last changed an entry's status, next to their name.
- Both migrations set `lock_timeout = 10s`: if a long-running query holds `School` or `Faculty`, they fail cleanly (and roll back) instead of queueing requests; mark the failed one `--rolled-back` and deploy again.
- **`20261019130000_feedback_school_keys`** ties feedback's sender and target faculty links, and a daily report's faculty link, to the row's school (composite keys) with `ON DELETE SET NULL ("…FacultyId")`, so deleting a profile still nulls only that link. Needs PostgreSQL 15+ (Neon runs 18). Rows are only written through the API, which never crosses schools; to check first (both must be 0):

  ```sql
  SELECT (SELECT count(*) FROM "Feedback" x WHERE (x."senderFacultyId" IS NOT NULL AND NOT EXISTS (SELECT 1 FROM "Faculty" f WHERE f.id = x."senderFacultyId" AND f."schoolId" = x."schoolId"))
            OR (x."targetFacultyId" IS NOT NULL AND NOT EXISTS (SELECT 1 FROM "Faculty" f WHERE f.id = x."targetFacultyId" AND f."schoolId" = x."schoolId"))) AS feedback,
         (SELECT count(*) FROM "DailyReport" x WHERE x."facultyId" IS NOT NULL AND NOT EXISTS (SELECT 1 FROM "Faculty" f WHERE f.id = x."facultyId" AND f."schoolId" = x."schoolId")) AS daily_reports;
  ```
- **Import keys.** Imported rows are now keyed with a teacher sender or target by faculty id (so the same teacher written differently is one row); rows imported earlier keep their old key, and an upload checks both, so nothing already imported comes in again. Large sheets are sent in chunks of 200 rows.

## Student feedback links (`20261030090000_student_feedback_links`, `20261030091000_student_feedback_check`)

A new table (`FeedbackLink`), four nullable columns on `Feedback` and a new direction, `STUDENT_TO_TEACHER`. Additive only, each in a transaction with `lock_timeout = 10s`; nothing to check before deploying.

- **One link per batch.** On the Feedback page, *Student feedback links* gives each batch a public link (`/feedback/<token>`, 32 random bytes). Admins can copy it, switch it off and on, or replace it (the old link stops working at once). Deleting the batch or school deletes its link.
- **No login.** The page lists the batch's active students (names only) and its assigned teachers who aren't inactive. A student picks their name and a teacher, and gives 1-5 stars and a 10-1,000 character comment.
- **Accepted risk: no identity check.** Anyone who has a batch's link sees that batch's student names and can send feedback as any of them; the 15-minute cool-down is per student, so one person can send one entry per name every 15 minutes. Ayush accepted this for now (decided 30 Oct 2026, kept after review). What limits it: the link is a 32-byte random token, it shows only one batch, no roll numbers, contacts or other students' feedback; admins can switch a link off or replace it at once if it leaks; admins see every entry with its student's name, and can dismiss any entry (which hides it from the teacher). A roll-number or date-of-birth check can be added later in one place, `PublicFeedbackService.submit`.
- **Limits.** One entry per student every 15 minutes (the student's row is locked while it's checked, so two at once can't both get in), plus a loose 120 requests a minute per IP, since a class often shares one IP.
- **Who sees what.** Admins see the student's name and batch under *Student -> Teacher*, which has its own counts and charts: the *All staff* tab and its numbers (this month, average rating, pending, actioned, rating chart, keywords) stay management and faculty feedback only, as before. Teachers see the entries about them under *From Students* with the rating, comment, batch and date, never the name (the API doesn't send it). Dismissed entries drop off the teacher's page; an inactive teacher sees none.
- **Kept as records.** An entry keeps the student's, batch's and teacher's names if any of them is deleted (`ON DELETE SET NULL ("studentId")` / `("batchId")`, checked in `schema-constraints.e2e-spec.ts`). The second migration widens `Feedback_direction_check` for the new direction; it's separate because Postgres can't use an enum value in the transaction that added it. Clear All Data removes the links with the rest.
- **Needs PostgreSQL 15+** for the `ON DELETE SET NULL (column)` form (Neon runs 18; four migrations already applied in production use the same form).

## PTM notes (`20261018150000_ptm_notes`)

A new table only (parent-teacher meeting notes), wrapped in a transaction with `lock_timeout = 10s`, so there is nothing to check before deploying.

- **Teachers write, admins read.** Teachers log meetings with the parents of students in their own batches, and read, correct or delete only the notes they logged. The school's admins read and print every teacher's notes under *PTM Notes* (by the sidebar's program and batch, a teacher, or a search) but can't change them: they are the teacher's record, kept for the student's record (the 5-in-1 report).
- **Checks.** Discussion notes are required, a meeting can't be logged for a day still to come (API), and a CHECK keeps the follow-up date on or after the meeting.
- **Kept as records.** A note names its batch and teacher as they were, so it still reads right after either is deleted (the links become null). Deleting a student removes their notes, as it does their counseling sessions (the delete confirmation says how many); Clear All Data removes them with the rest.
- **`20261019110000_ptm_note_school_keys`** ties a note's batch and faculty links to its school (composite keys, like the student link), with `ON DELETE SET NULL ("batchId")` / `("facultyId")` so deleting a batch or profile still nulls only that link. Needs PostgreSQL 15+ (Neon runs 18). Notes are only written through the API, which never crosses schools, so nothing should fail; to check first:

  ```sql
  SELECT count(*) FROM "PtmNote" n
  WHERE (n."batchId" IS NOT NULL AND NOT EXISTS (SELECT 1 FROM "Batch" b WHERE b."id" = n."batchId" AND b."schoolId" = n."schoolId"))
     OR (n."facultyId" IS NOT NULL AND NOT EXISTS (SELECT 1 FROM "Faculty" f WHERE f."id" = n."facultyId" AND f."schoolId" = n."schoolId"));
  ```

  It must be 0. Prisma warns that `SetNull` is set on a relation whose `schoolId` is required; the column list is what makes it safe. Prisma can't write the column list itself, so CI checks it on the migrated database (`apps/api/test/schema-constraints.e2e-spec.ts`); a later migration that regenerates these keys must keep it.

## Tests & Question Bank (`20261019090000_assessments`)

New enums and new tables only (the question bank, tests, their papers and results), wrapped in a transaction, so there is nothing to check before deploying. These tables feed the student reports, so they hold results question by question.

- **Question bank.** Each school's questions, with their author (a teacher, or an admin with no faculty link). CHECK constraints keep marks at 1-100 and negative marks at 0-9, and the answer consistent with the type: an MCQ has four options and an A-D answer, an Integer answer is a whole number, a Numerical answer is a number, and a Subjective question has no options (its model answer is optional).
- **Tests.** Scheduled for one batch at an IST date and time, with a length (1-720 minutes) and total (1-10000). Only Scheduled or Cancelled is stored, with a CHECK tying the cancellation time to the status; Ongoing and Completed follow from the clock.
- **Papers are copies.** A test's questions are copied from the bank when attached, so editing or deleting a bank question never changes a paper or its results (a deleted one keeps its copy, unlinked). A bank question appears on a paper at most once (a partial unique index). Once answers are entered against a paper it can't change.
- **Who grades.** Editing or cancelling a test is limited to the teacher who created it, or an admin. Entering results is open to any active teacher of the test's batch, so a class teacher or a substitute can enter marks; each save records who graded it.
- **Results.** One per student per test, present (with marks) or absent (with no marks or counts), held by a CHECK. Answers are stored per question with their outcome (correct, partial, incorrect, unattempted) and marks; an unattempted question earns nothing. Ranks and percentiles are worked out when read, so they never go stale.
- **Kept as records.** A student, or a batch, with test results can't be deleted (set a leaving or end date instead); a test with results is cancelled, not deleted. Deleting a batch with only scheduled tests takes them along. Clear All Data removes results, tests and questions with the rest of the academic data.
- Sets `lock_timeout = 10s` like the others; if it times out behind a long query on `Batch` or `Student`, mark it `--rolled-back` and deploy again.
- **`20261019100000_test_ends_at`** stores when each test ends (`startsAt` + `durationMinutes`, held by a CHECK), so the tests lists filter Scheduled / Ongoing / Completed and page in the database instead of reading a capped set. Existing tests get it from their start and length in the same transaction.
- **`20261019140000_assessment_school_keys`** ties a paper copy's bank question, and a question's or test's faculty member, to the row's school (composite keys with `ON DELETE SET NULL (column)`, PostgreSQL 15+), and gives `TestAnswer` a `testId` (filled from its result) so an answer always pairs a result and a paper question of the same test. Rows are only written through the API, which never crosses schools or tests; to check first (all must be 0):

  ```sql
  SELECT (SELECT count(*) FROM "Question" x WHERE x."facultyId" IS NOT NULL AND NOT EXISTS (SELECT 1 FROM "Faculty" f WHERE f.id = x."facultyId" AND f."schoolId" = x."schoolId")) AS questions,
         (SELECT count(*) FROM "Test" x WHERE x."facultyId" IS NOT NULL AND NOT EXISTS (SELECT 1 FROM "Faculty" f WHERE f.id = x."facultyId" AND f."schoolId" = x."schoolId")) AS tests,
         (SELECT count(*) FROM "TestQuestion" x WHERE x."questionId" IS NOT NULL AND NOT EXISTS (SELECT 1 FROM "Question" b WHERE b.id = x."questionId" AND b."schoolId" = x."schoolId")) AS papers,
         (SELECT count(*) FROM "TestAnswer" a JOIN "TestResult" r ON r.id = a."resultId" JOIN "TestQuestion" p ON p.id = a."testQuestionId" WHERE r."testId" <> p."testId") AS mixed_answers;
  ```
  The migration rewrites `TestAnswer` (it adds and fills `testId`), so that table is locked while it runs: about 40 s for 3 million answers on a scratch database, during which reading or saving answers waits. `lock_timeout` only limits waiting to *get* the lock, not how long the migration runs. The feature is new, so a production deploy now should take moments; deploy it at a quiet time if answers have grown large.

## Student Reports (`20261019150000_student_reports`)

New enums, three new tables and two nullable columns on `Assignment`, in a transaction with `lock_timeout = 10s`. Nothing to backfill or check before deploying. Needs PostgreSQL 15+ for `ON DELETE SET NULL (column)` (Neon runs 18).

- **What the reports read.** The 5-in-1 report is worked out on each request from records other modules already keep: test results and their answers, graded assignments, attendance and PTM notes. Nothing is copied. The new tables hold only what no module collected before.
- **`DailyRating`.** Student Ratings: one row per student, day and teacher, with four dimensions held at 1-5 by a CHECK. The batch and teacher links are school-tied and null out (`SET NULL (column)`) when the batch or profile is deleted. Ratings go with a deleted student, and the delete confirmation counts them.
- **`StudentMark`.** Term marks, from uploaded report sheets or Generate Progress Report. There is one row per student, academic year, term and subject. CHECKs keep marks between 0 and max marks, max marks above 0, and attendance at 0-100. Marks are records: a student or batch with marks can't be deleted (set a status or end date instead).
- **`ProgressReport`.** Teacher and principal remarks for a student's term. The report's subjects are that term's marks, and rank and percentile within the batch are worked out when read, so they never go stale.
- **`Assignment.chapterId` / `topic`.** An optional curriculum chapter (school-tied, nulled if the chapter is deleted) and topic. Graded assignments then join test answers in topic strength.
- Clear All Data removes ratings, marks and remarks with the rest of the academic data.
- If the migration times out behind a long query on `Assignment`, mark it `--rolled-back` and deploy again.

## Account settings (`20261020090000_account_settings`)

New tables and one nullable column, in a transaction with `lock_timeout = 10s`. Nothing to backfill or check before deploying.

- **Profile picture.** Any account can paste an https link (`User.avatarUrl`) or upload a picture.
  - The browser crops an upload to a square and resizes it to 256 px before sending.
  - It's kept in `UserAvatar`: one row per account, at most 256 KB, JPEG, PNG or WebP. A CHECK holds the type and size, and the bytes are checked against the type.
  - It's served only to its owner, at `GET /api/auth/avatar`, as its stored type (`nosniff`) and with `Cache-Control: no-store`, so a shared computer keeps no copy after sign-out.
  - It's kept with the account, not in a school's R2 storage, because an account spans schools.
- **Syllabus Updates.** These show as in-app notifications (the bell, `Notification`).
  - When a chapter's syllabus status changes (a card moved, an edit or an import), the school's admins and the batch's active teachers who keep the preference on are told.
  - The person who made the change is never told.
  - A user reads a school's notifications only while they're an active member of it (and, as a teacher, while their faculty profile isn't inactive; on leave still counts).
  - A status is read under a row lock before each change, so two identical moves at once notify once.
  - Read notifications older than 60 days are pruned.
  - Clear All Data removes a school's notifications.
- **Email Notifications.** This is the daily report digest.
  - It's **opt-in**: off for every account until its owner turns it on (see `20261020100000_digest_opt_in`).
  - Once `DIGEST_HOUR_IST` (default 19, i.e. 7 PM India time) has passed, the API emails each account that turned it on. On Vercel Hobby the daily crons fire between about 19:30 and 22:30 IST (see "Hobby limits and what changes on Pro" above); locally the in-process scheduler sends from the digest hour.
  - An admin gets each of their schools' daily teacher reports for the day: how many came in, late or flagged, and who hasn't reported.
  - A teacher gets their own reports for the day and any that are flagged.
  - Digests go only to **verified** addresses, so school data never reaches an address nobody confirmed.
  - `EmailDigest` records one row per account and day, claimed before each attempt. Several API instances send each digest once.
  - A failed send is retried on a later run (every 10 minutes locally; the next cron entry on Vercel), at most 3 times a day. A run stops after 5 failed sends in a row (a spent mailbox quota, say) and leaves the rest to the next tick.
  - `DIGEST_ENABLED=false` stops the digest emails; pruning old rows goes on. Locally, set it in `apps/api/.env`. On Vercel the pipeline writes the API's environment, so set the `DIGEST_ENABLED` variable in GitHub instead (Settings → Environments → `production` → Environment variables) to `false`, and run **Setup Vercel** or a release for it to take effect. Vercel applies an environment change at the next deployment, so after Setup Vercel alone the live API keeps sending until the next release (see [GitHub `production` environment and secrets](#github-production-environment-and-secrets)). A value set in the Vercel dashboard is overwritten by the next release. Without SMTP settings (development), digests are logged, not sent.
- The `ALTER TABLE "User"` (the new column and its CHECK) takes a brief exclusive lock on `User`. If the migration times out behind a long transaction, mark it `--rolled-back` and deploy again:

  ```bash
  pnpm --filter api exec prisma migrate resolve --rolled-back 20261020090000_account_settings
  pnpm --filter api exec prisma migrate deploy
  ```

## Digest opt-in (`20261020100000_digest_opt_in`)

In a transaction with `lock_timeout = 10s`.

- `User.emailNotifications` now defaults to **false**, and the migration sets it to false for **every existing account**, so no one gets the daily digest they never asked for. Users who want it turn it on in Preferences. Tell admins before deploying if any relied on it.
- `EmailDigest` gains `attempts` (1–10, checked by the database) and `claimedAt`, and `sentAt` becomes nullable (null while a digest is failing). Existing rows count as sent, one attempt.
- The `UPDATE` on `User` takes row locks on every account. If it times out behind a long transaction, mark it `--rolled-back` and deploy again:

  ```bash
  pnpm --filter api exec prisma migrate resolve --rolled-back 20261020100000_digest_opt_in
  pnpm --filter api exec prisma migrate deploy
  ```

## File storage (Cloudflare R2)

Uploaded files (student photos now) are private. The browser uploads straight to the bucket with a short-lived signed URL, the API then checks the size and the file's real type before using it, and every download is a signed URL valid for 15 minutes.

1. Create an R2 bucket (keep public access off) and an API token with Object Read & Write on it.
2. Set `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` and `R2_BUCKET` on the API (all four, or none).
3. Add a CORS rule to the bucket so the web app can upload and show files:

   ```json
   [{ "AllowedOrigins": ["https://<your web origin>"], "AllowedMethods": ["PUT", "GET"], "AllowedHeaders": ["Content-Type"], "MaxAgeSeconds": 3600 }]
   ```

4. Add a lifecycle rule that deletes objects under the `uploads/` prefix after 1 day. The browser uploads to `uploads/<school>/<file>`; completing the upload checks the bytes and moves them to the key they are served from. The signed upload URL stays valid for its few minutes even after that, so a second PUT with it could leave bytes behind under `uploads/`. They are never served, and this rule removes them.

Without these settings, production refuses uploads with a clear message (everything else works). For development without R2, set `FILE_STORAGE=local` (the API refuses to start with it in production): files then go to `apps/api/.storage` (git-ignored, served through the API with signed links that stop working when the API restarts), and an upload link stops working once its file is completed. Uploads that are never completed, and photos never attached to a student, are removed after a day; deleting a student, Clear All Data and deleting a school remove their files too.

## After deploying the invite-code change: review existing admins

Before this change, any admin account that entered a school's invite code, the same code teachers use, became an ADMIN of that school. Nothing records which code was used, so review every admin who is not the school's owner:

```bash
pnpm --filter api admins:audit -- --before 2026-10-11T00:00:00Z
```

(use the time the change was deployed for `--before`; the script is read-only). To revoke one that shouldn't have admin rights:

```sql
UPDATE "SchoolMembership" SET "status" = 'REVOKED' WHERE "id" = '<membership id from the report>';
```

A revoked member cannot rejoin with an invite code. Then rotate the school's codes from its dashboard (the refresh button next to each code), since the old teacher code is the one that leaked admin access.

## Admin signup code (`ADMIN123`) is development-only (`20261012060000_revoke_admin123`)

`ADMIN123` used to be a permanent public code that let anyone create an admin account. The migration revokes it in every environment (a migration can't tell production from development). Accounts already created with it keep working; only new signups with it are refused.

- **Production:** issue a private code per client with `pnpm --filter api invite:create -- "Client name" --max-uses 1 --days 14`. After deploying, confirm the revoke:

  ```sql
  SELECT code, "revokedAt" FROM "AdminInviteCode" WHERE code = 'ADMIN123';  -- revokedAt must be set
  ```

  Also review admins who signed up with it (`pnpm --filter api admins:audit`, see above).
- **Development** (local database or the Neon `dev` branch): `NODE_ENV=development pnpm --filter api seed:dev` re-enables it. The script refuses to run when `NODE_ENV` is `production` or unset.

## Environment

See `apps/api/.env.example`. Production refuses to start without `WEB_ORIGIN` and SMTP settings. Email verification is always on for every account; the old `REQUIRE_EMAIL_VERIFICATION` setting is no longer read and can be removed from the environment. Set `TRUST_PROXY` to the number of proxies in front of the API.

## CI

Three workflows in `.github/workflows` start the Go pipeline; see [Deploying on Vercel](#deploying-on-vercel). `pr.yml` runs on every pull request (Node 24): install → `pipeline check` (typecheck, lint, unit tests, build) and, in a second job, `pipeline e2e` against a throwaway Postgres 17 service with all migrations applied from scratch. `release.yml` runs the same checks on every push to `main`, then releases. `setup.yml` is manual. Node 20 isn't supported (the API tests crash a vitest worker).
