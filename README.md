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

The online calendar uses the scheduler's real employee IDs. Its **העבר לסידור העבודה** button stages only the displayed month here after normal authentication. Exact origin, opener and nonce checks are required. Trusted origins include the hosted calendar and local ports 4173/4174; extra origins require `VITE_CALENDAR_ORIGINS` before rebuilding. Receipt means preview receipt, not user application or cloud-save confirmation. No scheduling data returns to the calendar. Files remain the fallback for browser popup/opener restrictions.

Morning/night/full-day blocks are separate monthly metadata, not assignments. Existing shifts, manual constraints, recurring restrictions, employees and events are preserved. Conflicting assigned shifts stay assigned and are flagged. The generator and validator honor exact-date blocks, including fallback paths. Reimport replaces only the previously imported blocks for the month; an explicitly applied empty snapshot clears those blocks. Monthly history, local persistence, loading and realtime updates include imports. Import-only cloud saves write only this namespace and timestamps.

23 automated parser, model, generator, persistence and transport tests pass. The production build passes. Browser QA covers CSV and a 390px import dialog. Live Chrome verification completed on 2026-12-06 with explicit owner approval: Ran 2026-12-01 full day, Gershon 2026-12-02 morning only, and Moti 2026-12-03 night only transferred through the actual button, automatically matched real IDs and were applied to the cloud-connected scheduler. The existing Ran morning assignment remained assigned and was flagged as conflicting. A canonical SHA-256 signature of all 184 assigned cells, assignment metadata and day events was identical before import, after import and after cleanup: dbd5b74e2a88c731385492faad5854582a2032c876f7a9a7d75f2f4613c199f9. All temporary calendar marks and imported blocks were then cleared through the apps and verified absent by an authorized server read. Immutable audit/tombstone records are intentionally retained. Email authorization and a real email receipt remain pending. See `docs/AVAILABILITY_IMPORT.md` for the wire format.
