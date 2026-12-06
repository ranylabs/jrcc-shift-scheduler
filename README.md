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

## Firebase Hosting deployment

Current scheduler: **https://workflow-arangement.web.app/**. It uses the existing Firebase project `workflow-arangement`. The availability calendar is hosted separately at **https://jrcc-team-calendar.web.app/**.

```sh
npm ci
npm test
npm run build:firebase
firebase deploy --only hosting --project workflow-arangement
```

Do not deploy database rules from this scheduler checkout as part of a frontend update. The calendar's separately tested rules preserve existing scheduler access and protect its new collections. No billing plan was enabled. The GitHub Pages workflow remains configured for main; the current update is retained in draft PR #1 instead of pushing main after automatic approval review rejected that production-triggering push.

## Calendar availability import

**ייבוא אי־זמינות** accepts version-1 JRCC calendar JSON or row-based scheduling CSV up to 2MB. It validates month, dates, types, flags and duplicate records. Review employee mapping and the preview before applying. Unknown employees require mapping or explicit skipping; none are created automatically.

The online calendar uses the scheduler's real employee IDs. Its **העבר לסידור העבודה** button automatically applies only the displayed month after normal authentication and cloud loading. Unknown or ambiguous identities open a mapping review. Exact origin, opener and nonce checks are required. Trusted origins include the hosted calendar and local ports 4173/4174; extra origins require `VITE_CALENDAR_ORIGINS` before rebuilding. The applied acknowledgement follows successful availability-only cloud persistence. A review acknowledgement means the mapping still needs attention. No scheduling data returns to the calendar. Files remain the fallback for browser popup/opener restrictions.

Morning/night/full-day blocks are separate monthly metadata, not assignments. Existing shifts, manual constraints, recurring restrictions, employees and events are preserved. Conflicting assigned shifts stay assigned and are flagged. The generator and validator honor exact-date blocks, including fallback paths. Reimport replaces only the previously imported blocks for the month; an explicitly applied empty snapshot clears those blocks. Monthly history, local persistence, loading and realtime updates include imports. Import-only cloud saves write only this namespace and timestamps.

27 automated parser, model, generator, persistence and transport tests pass. The production build passes. Browser QA covers CSV and a 390px import dialog. Live Chrome verification completed on 2026-12-06 with explicit owner approval: Ran 2026-12-01 full day, Gershon 2026-12-02 morning only, and Moti 2026-12-03 night only transferred through the actual button, automatically matched real IDs and were applied to the cloud-connected scheduler. The existing Ran morning assignment remained assigned and was flagged as conflicting. A canonical SHA-256 signature of all 184 assigned cells, assignment metadata and day events was identical before import, after import and after cleanup: dbd5b74e2a88c731385492faad5854582a2032c876f7a9a7d75f2f4613c199f9. All temporary calendar marks and imported blocks were then cleared through the apps and verified absent by an authorized server read. Immutable audit/tombstone records are intentionally retained. Email authorization, installation and real inbox receipt have now been verified. See `docs/AVAILABILITY_IMPORT.md` for the wire format.


## Direct transfer and marker correction — 2026-12-06

The live calendar button now applies the selected month automatically after scheduler authentication and cloud loading. Exact shared employee IDs and names are required for direct transfer. Unknown, ambiguous or changed identities open the reviewed mapping screen; file imports retain review. The receiver waits for the availability-only cloud save before acknowledging successful application. Only control acknowledgements return to the calendar. Existing assignments, metadata and events are preserved. Old reviewed mappings cannot override a shared ID.

The reported Alexa/Gershon and Tranto/Yasmin mismatch was visual overflow: an empty full-height assignment element pushed its following availability marker into the next row. Server identity mappings were correct. The primary marker now uses the existing scheduler shift-letter element and theme font size, weight and color. When a shift already exists, it stays prominent and a contained secondary marker shows the restriction. Conflict outlines survive the existing style resets. Mobile provides horizontal scrolling instead of shrinking the letters.

Verification: 27 scheduler tests, 54 local calendar tests and production builds pass. Live January 2027 transfer applied nine existing reports for Alexa and Tranto without a confirmation dialog, automatically switching from December when needed. DOM geometry and screenshots confirmed markers remain inside the correct employee cells with the user's 22px/600 scheduler theme. Partial-shift and conflict placement were checked locally with fictional staff; a 390px viewport preserved readable cells through horizontal scrolling. Server signature checks confirmed December's 184 assignments and January's empty assignment map, metadata and events stayed identical. No new live test entries were created.

Email notifications are active as of 2026-12-06 after the owner completed Google authorization. The installer completed successfully, and the Apps Script trigger list showed exactly one time-based sendCalendarNotifications trigger. Server configuration confirms enabled=true and recipient ranyakar@gmail.com. A real full-day test notification for Ran on 2026-12-01 was received in that Gmail inbox at 13:49 Israel time; the temporary mark was removed and server cleanup verified. No scheduler assignments were changed and no paid services were activated.


## Daily email update — 2026-12-06

Owner-authorized Google email is active. Immediate per-action emails were replaced at the user's request by one daily digest around 08:00 Asia/Jerusalem, first due 2026-12-07. Changes since the previous summary are grouped by employee and final date/shift; unchanged days send no email. Eleven digest tests pass. The daily trigger, server settings and real read-only query were verified; the first scheduled digest awaits its due time. Existing inbox transport was already verified.
