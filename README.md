# Thrivr

Thrivr brings health, lifestyle and budget together. It manages daily logs, lab results, documents, checklists, calendar events, and general health insights. Each user has a private account and can consent to reciprocal read-only partner sharing. It runs on the AWS Amplify backend (managed Postgres, auth and data API).

The app's insights are general information only—not medical advice or a substitute for care from a qualified health professional.

## Features

- Self sign-up with name, email, password, date of birth and sex; optional height, weight and phone. Details are saved to the private profile after authentication and remain editable. If profile saving fails after account creation, sign in to retry; missing signup details stay in memory only and are not stored in browser storage.
- Email is the account's unique identifier and cannot be changed after signup; it is shown read-only in the profile. Account name changes are synchronized to the account-management table when the current account is loaded, while DOB, phone, height and weight remain in private app data.
- Per-user data: every row is owned by one user and protected by row-level security. Accepted partners receive SELECT access only; write permissions remain owner-only.
- The first account created becomes the admin. Admins can disable/enable accounts and grant or revoke admin, but cannot read other users' health data
- Configurable dashboard, daily logs, lab trends, calendar, document uploads (up to 8 MB each), checklists
- Features are grouped under three sidebar tabs: **LifeStyle** (Daily log, Calendar, Checklist), **Health** (Dashboard, Preparation, 2027 Goals, Partner, Labs, Documents, Upload), and **Budget** (Carrier, Documents, Upload). Documents and Upload share the existing mixed medical-record/bill storage. Open a group, then choose a feature; the header links back to its group.
- **Health / Partner**: invite an existing account by its sign-in email. Only the recipient can accept. Acceptance shares all app data in both directions, including DOB/contact details, health records, goals, documents and bills. Partner viewing has no edit/delete controls, and the database rejects partner writes. Each account can have one pending invitation or accepted partner. Either participant can decline, cancel or unlink. Unlinking or disabling an account blocks new shared reads immediately; the viewer refreshes every 15 seconds. Previously downloaded or displayed copies cannot be recalled. Admin status never bypasses these sharing rules.
- **Health → 2027 Goals**: a private pregnancy-preparation plan with an optional weekly workout-minute target and an optional clinician-agreed goal weight. Planning dates are edited in the profile, not duplicated in Goals. Workout minutes and calories burned use Monday-to-today daily logs, including today's values, even before a goal plan is created. Weight progress keeps the starting measurement captured when the plan is created (or the first weight recorded afterwards). Editing targets preserves the baseline. Weight-loss progress is paused outside preconception; this feature does not recommend weight-loss rates or predict pregnancy.
- Edit profile is opened by clicking your name at the bottom of the sidebar: name, DOB, phone, sex, height, current weight, optional cycle length and pregnancy planning dates (email is read-only). The **Sign out** button is on this screen; there is no top header bar. Feature pages show a breadcrumb (e.g. Health / Labs) at the top of the main content area. Edit profile is not a navigation tab or home card. Changing sex updates standard checklist tasks and preserves custom tasks and completed history. Existing phase, legacy target date and weight goal are not overwritten. Older profiles retain their birth year until an actual DOB is supplied; birthdays are never fabricated.
- Dashboard and 2027 Goals share a pregnancy timeline with separate start-trying and conception countdowns, a planned delivery estimate (conception + 266 days), and an estimated due date (last period + 280 days, assuming a typical 28-day cycle). A start-trying date alone never produces a delivery estimate. These dates do not confirm pregnancy; a clinician and ultrasound can revise the due date. Dates may extend beyond 2027. Older goal-plan start-trying dates remain available until the profile supplies or explicitly clears that date. Status and calendar milestones use the profile timeline when available.
- Daily log records workout time and self-reported calories burned in kcal, with today's and weekly totals shown on Dashboard and in 2027 Goals. Missing calorie entries remain “not logged,” not zero; negative activity values are rejected. Calories are not converted into a calorie-intake or weight-loss prescription.
- Preparation overview with general nutrition and habit guidance, weight-goal tracking, and a medication list using clinician/label instructions. Daily log records food notes and medications taken; no dose recommendations, interaction checking, or automatic reminders.
- Period-based fertile-window estimates shared by Preparation, Dashboard, and Calendar. Enter a usual cycle length with one logged period, or log two period starts. Estimates use up to six recent cycle intervals and assume ovulation about 14 days before the next period; predictions are withheld for variable cycles, intervals outside 21–35 days, or a predicted period date that has passed. Period days separated by more than five days are treated as separate starts, so missing logs can affect estimates. Estimates cannot confirm ovulation and must not be used as contraception.
- Reads details from uploaded PDFs with selectable text, in the browser: lab values (can be added to Labs) and amount due, due date, billing period and usage from phone, electricity and water bills
- Carrier tab for uploading T-Mobile PDF bills and listing them by amount due, due date and billing period

## Architecture

For a couple, create two separate accounts. Signup saves personal details after authentication. Existing accounts without a completed profile open **Edit profile** first. To edit later, click your name at the bottom of the sidebar; on mobile, open the navigation menu first. To share, open **Health / Partner**, send an invitation to the other account's email, and have that person accept in their own account. Private health/contact details are stored in app data, not the admin-visible account table. Shared views are read-only, and either person can unlink. Use **Preparation** for the overview and **Daily log** to record measurements, period days, food, and medications. Weight goals and medication/supplement decisions should be agreed with a clinician, especially when pregnancy is possible.

| Piece | Service |
| --- | --- |
| Hosting | Amplify Hosting (Vite build in `dist/`) |
| Login | Amplify backend auth (email + password) |
| Data | Amplify backend Postgres, accessed through the data API with row-level security |
| Schema | SQL files in `migrations/`, applied on every deployment |
| Admin | `profiles` table with `is_admin` / `enabled` flags, enforced by RLS policies |

## Deploy

1. Push this repo to the branch your Amplify app deploys from. Each deployment applies new files in `migrations/`.
2. Open the deployed site right away and choose **Create an account**. The first account created becomes the admin and sees an **Admin** tab.
3. Everyone else can sign up; the admin can disable accounts from the **Admin** tab. A disabled user can still sign in but cannot read or save data.

If the app has no backend yet, add one first (see the Amplify docs: *Add or remove a backend*). `amplify.jsonc` holds the app name, build settings, and auth settings.

### Single production deployment

The app deploys only to the `production` environment from the `Dev` branch, at the stable URL `https://<app-name>.amplify.app`. The `preview` environment tracks no branches, so pushes to other branches and pull requests don't deploy. One-time setup:

```sh
aws amplifygen3 app edit --git . --git-branch Dev        # Dev deploys to production
aws amplifygen3 env edit --env preview --git-branch ""   # stop preview deployments
```

Each build prints the production URL at the end of the build log (`==> App URL: …`). To use `main` as production later, rerun the first command with `--git-branch main`.

## Run locally

Requires Node.js 24+, Docker or Finch, and the AWS CLI v2 (`aws amplifygen3`).

```sh
npm install
npm start   # runs `aws amplifygen3 local run`: starts the local backend, applies migrations, and runs the dev server
```

### Available scripts

| Command | Purpose |
| --- | --- |
| `npm start` | Run the full app locally (`aws amplifygen3 local run`) |
| `npm run dev` | Start the Vite frontend (needs `AMPLIFY_BACKEND_URL` and `AMPLIFY_BACKEND_PUBLISHABLE_KEY`) |
| `npm run build` | Type-check and build the frontend |
| `npm run build:amplify` | Build, then print the deployed app URL (used by Amplify deployments) |
| `npm run lint` | Run Oxlint |
| `npm run test:partners` | Verify consent, read-only access and revocation against embedded PostgreSQL |
| `npm run preview` | Preview the frontend build |

## Project layout

```text
src/
  components/  React UI, organized by feature (admin, auth, calendar, dashboard, views)
  backend/     Backend client, session/admin helpers, persistence hooks
  domain/      Data models, health insights, and milestones
  App.tsx      Sign-in gate and application composition
migrations/    SQL tables, grants and row-level security policies
amplify.jsonc  App name, build settings and auth settings
```

## CI

The GitHub Actions workflow runs on pushes, pull requests, and manual dispatch. It installs dependencies from the public npm registry, runs `npm run build`, and uploads `dist/` as the `thrivr-frontend` artifact; it does not deploy the app.
