# JRCC maintenance instructions

Read `docs/PROJECT_CONTEXT.md` before modifying either JRCC application. The owner communicates in Hebrew; keep replies short and concrete.

## Repositories and production

- Calendar: private `ranylabs/jrcc-team-calendar`, branch `main`, Firebase site `jrcc-team-calendar`.
- Scheduler: `ranylabs/jrcc-shift-scheduler`, full application branch `codex/availability-import-20261206`, Firebase site `workflow-arangement`.
- Both use Firebase project `workflow-arangement`. Scheduler `main` publishes ONLY the existing legacy GitHub Pages redirect. Never replace it with the full application without an explicit request.
- These sites are operational. Do not write production test data, rename/deactivate employees, change account bindings or overwrite schedules merely to test a change. Use fixtures and the emulator.

## Preserve behavior

- Existing manual and automatic transfer is one-way, monthly and matched by stable employee IDs; never by row number. Only `availabilityImport` is replaced, preserving `schedule`, `scheduleMeta`, `dayEvents` and other months.
- Keep the current scheduler marker typography, neutral conflict styling and PDF/print filtering. Do not change ScheduleCell/CalendarGrid/CSS for an infrastructure-only change.
- Scheduler owns staff names/order/active status; calendar owns private login emails/roles/notes. Deactivate rather than hard-delete staff; preserve history.
- Firestore server rules enforce own-entry edits and monthly lock/deadline; administrators always bypass locks. Keep Israel timezone inclusive end-of-day semantics.
- Daily email digest around 08:00 Israel time and independent five-minute deadline transfer are Apps Script triggers. Never reinstall/replace the mail trigger when changing the deadline worker. No paid services or Blaze unless explicitly requested.

## Work and checks

- Calendar: `npm ci`, `npm test`, `npm run build`. `npm run build:worker` regenerates the server import bundle. Do not independently edit vendored scheduler engine files in `apps-script/shared/`.
- Firestore integration: Java 21+, Firebase CLI; `firebase emulators:exec --only firestore --project demo-jrcc-calendar --non-interactive "npm run test:rules"`. All data must stay in that demo emulator. Tests expect port 8087.
- Scheduler: `npm ci`, `npm test`, `npm run build:firebase`. Supply its public Firebase web configuration as described in its `.env.example` before building for production. Never commit credentials or generated `gha-creds-*.json` files.
- Prefer focused tests matching the change. Do not repeat expensive checks after they pass unless code changed or evidence remains unresolved.

## Publication

- Read `docs/CLOUD_OPERATIONS.md`. The owner has authorized cloud maintenance and publication of requested fixes. Complete and verify the concrete fix before publishing; do not introduce an extra permission loop for routine authorized changes.
- The GitHub `JRCC Hosting` workflow has separate **check** and **publish** modes; check never creates a Hosting release. Publishing must be an explicit requested-fix action, not an automatic side effect of pushing code.
- Deploy Hosting only. Never deploy bundled Firestore rules without reading the current deployed rules, merging concurrent changes, and rerunning emulator tests. Never deploy all Firebase services by default.
- Hosting credentials use short-lived GitHub OIDC, not the owner's personal Google login. No production database access is granted by the hosting publication identity.
- Preserve pre-existing edits; keep code and handoff documentation committed/pushed so phone-only Cloud tasks can resume.
