# sched rcc app

Monthly shift scheduling app built with React + Vite + Firebase.

## Setup

1. Install dependencies: `npm install`
2. Copy `.env.example` to `.env` and fill Firebase values.
3. Run locally: `npm run dev`

## Access Control (Firestore-driven)

Access is controlled by Firestore document:

- `appConfig/security`
- field: `allowedEmails` (array of lowercase emails)

Default admin emails:

- `ranyakar@gmail.com`
- `rcchaifa@gmail.com`

How to add users (no code changes):

1. Open Firebase Console -> Firestore.
2. Edit document `appConfig/security`.
3. Add/remove emails in `allowedEmails`.
4. Save.

If `allowedEmails` is missing/empty, access is denied by default.

## Theme Persistence

Theme settings are saved per user in Firestore:

- path: `users/{uid}/settings/ui`
- field: `theme`

After login, the app loads theme automatically. Theme changes are auto-saved (debounced).

## Firestore Rules

Rules are in `firestore.rules`.
Paste that file in Firebase Console -> Firestore Rules and click **Publish**.

## Deploy (GitHub Pages)

Deployment is automatic via GitHub Actions on every push to `main`.

- Workflow: `.github/workflows/deploy.yml`
- Build output: `dist`
- Site URL: `https://ranylabs.github.io/jrcc-shift-scheduler/`

No manual copy to `docs` is required.

## Calendar availability import

The **ייבוא אי־זמינות** toolbar action accepts version-1 `jrcc.availability` JSON or the calendar's row-based scheduling CSV (maximum 2MB). It validates the month, Gregorian dates, types, flags and duplicate employee/date records. Review employee mapping and the preview before applying. Unknown employees require mapping or an explicit skip; no employees are created automatically.

Morning, night and full-day blocks are stored separately in the monthly `availabilityImport` namespace. They constrain generation and validation for the exact date. Night belongs to the date it starts. Existing shifts, manual constraints, recurring restrictions, day events and employee settings are preserved. Conflicts stay assigned and are flagged for review. Reimport replaces only previously imported blocks for that month; applying an empty snapshot clears those blocks. Old saved months without this field remain compatible. Monthly history, local persistence, cloud loading and realtime subscriptions include imports. Import-only saves update only availability and timestamps in Firestore, preserving concurrent assignments.

### Direct one-way transfer

The calendar's **העבר לסידור העבודה** button opens this app and stages the selected month in the same preview after authentication. Review and apply remain explicit. Nothing sends scheduling data back to the calendar. This is a manual snapshot, not continuous synchronization. The calendar stays open during transfer; the sender times out after three minutes. File import is the fallback for popup/opener restrictions.

Trusted calendar origins default to loopback ports 4173 and 4174 (`localhost` and `127.0.0.1`). Add the exact future hosted calendar origin through the public build variable `VITE_CALENDAR_ORIGINS` (comma-separated). Origin, opener and nonce checks are required; changing the query string cannot add a trusted origin. The import UI and message receiver remain inside the existing authenticated/allowlisted app. Existing scheduler edit permissions are retained; this feature does not introduce a new role model. Private notes, emails, profile fields and audit data are never imported.

The companion local calendar is configured to open `https://ranylabs.github.io/jrcc-shift-scheduler/`. These source changes must be released before the live app can receive transfers. No deployment or cloud changes were performed while implementing this feature.

### Validation

```sh
npm ci
npm test
npm run build
```

23 Node tests cover parsing, leap dates, invalid/duplicate entries, reviewed mapping, exact-date blocks, generator fallbacks, conflicts, idempotent reducer replacement, preservation, local JSON round trips and trusted-message transport. Browser QA with synthetic data verifies direct cross-origin transfer, preview, conflicts, preservation of existing morning/night shifts and responsive import UI. It uses the actual modules without Firebase; authenticated Firestore integration still requires staging verification. See `docs/AVAILABILITY_IMPORT.md` for the wire contract and operational notes.
