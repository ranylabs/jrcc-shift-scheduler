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

## Legacy GitHub Pages URL

https://ranylabs.github.io/jrcc-shift-scheduler/ redirects automatically to the canonical Firebase app. The main-branch GitHub Pages workflow publishes only the static legacy-redirect directory, including its 404 fallback. It does not publish a second scheduler frontend. Deploy application changes to Firebase Hosting using the instructions below.

## Firebase Hosting deployment

Current scheduler: **https://workflow-arangement.web.app/**. It uses the existing Firebase project `workflow-arangement`. The availability calendar is hosted separately at **https://jrcc-team-calendar.web.app/**.

```sh
npm ci
npm test
npm run build:firebase
firebase deploy --only hosting --project workflow-arangement
```

Do not deploy database rules from this scheduler checkout as part of a frontend update. The calendar's separately tested rules preserve existing scheduler access and protect its new collections. No billing plan was enabled. The GitHub Pages workflow now publishes only the explicitly requested legacy redirect from main; the complete application source remains in draft PR #1.

## Calendar availability import

**ייבוא אי־זמינות** accepts version-1 JRCC calendar JSON or row-based scheduling CSV up to 2MB. It validates month, dates, types, flags and duplicate records. Review employee mapping and the preview before applying. Unknown employees require mapping or explicit skipping; none are created automatically.

The online calendar uses the scheduler's real employee IDs. Its **העבר לסידור העבודה** button automatically applies only the displayed month after normal authentication and cloud loading. Unknown or ambiguous identities open a mapping review. Exact origin, opener and nonce checks are required. Trusted origins include the hosted calendar and local ports 4173/4174; extra origins require `VITE_CALENDAR_ORIGINS` before rebuilding. The applied acknowledgement follows successful availability-only cloud persistence. A review acknowledgement means the mapping still needs attention. No scheduling data returns to the calendar. Files remain the fallback for browser popup/opener restrictions.

Morning/night/full-day blocks are separate monthly metadata, not assignments. Existing shifts, manual constraints, recurring restrictions, employees and events are preserved. Conflicting assigned shifts stay assigned and are flagged. The generator and validator honor exact-date blocks, including fallback paths. Reimport replaces only the previously imported blocks for the month; an explicitly applied empty snapshot clears those blocks. Monthly history, local persistence, loading and realtime updates include imports. Import-only cloud saves write only this namespace and timestamps.

36 automated parser, model, generator, persistence, transport and roster tests pass. The production build passes. Browser QA covers CSV and a 390px import dialog. Live Chrome verification completed on 2026-12-06 with explicit owner approval: Ran 2026-12-01 full day, Gershon 2026-12-02 morning only, and Moti 2026-12-03 night only transferred through the actual button, automatically matched real IDs and were applied to the cloud-connected scheduler. The existing Ran morning assignment remained assigned and was flagged as conflicting. A canonical SHA-256 signature of all 184 assigned cells, assignment metadata and day events was identical before import, after import and after cleanup: dbd5b74e2a88c731385492faad5854582a2032c876f7a9a7d75f2f4613c199f9. All temporary calendar marks and imported blocks were then cleared through the apps and verified absent by an authorized server read. Immutable audit/tombstone records are intentionally retained. Email authorization, installation and real inbox receipt have now been verified. See `docs/AVAILABILITY_IMPORT.md` for the wire format.


## Direct transfer and marker correction — 2026-12-06

The live calendar button now applies the selected month automatically after scheduler authentication and cloud loading. Exact shared employee IDs and names are required for direct transfer. Unknown, ambiguous or changed identities open the reviewed mapping screen; file imports retain review. The receiver waits for the availability-only cloud save before acknowledging successful application. Only control acknowledgements return to the calendar. Existing assignments, metadata and events are preserved. Old reviewed mappings cannot override a shared ID.

The reported Alexa/Gershon and Tranto/Yasmin mismatch was visual overflow: an empty full-height assignment element pushed its following availability marker into the next row. Server identity mappings were correct. The primary marker now uses the existing scheduler shift-letter element and theme font size, weight and color. When a shift already exists, it stays prominent and a contained secondary marker shows the restriction. Assigned-shift conflicts do not add a colored outline to the calendar. Mobile provides horizontal scrolling instead of shrinking the letters.

Verification: 27 scheduler tests, 54 local calendar tests and production builds pass. Live January 2027 transfer applied nine existing reports for Alexa and Tranto without a confirmation dialog, automatically switching from December when needed. DOM geometry and screenshots confirmed markers remain inside the correct employee cells with the user's 22px/600 scheduler theme. Partial-shift and conflict placement were checked locally with fictional staff; a 390px viewport preserved readable cells through horizontal scrolling. Server signature checks confirmed December's 184 assignments and January's empty assignment map, metadata and events stayed identical. No new live test entries were created.

Email notifications are active as of 2026-12-06 after the owner completed Google authorization. The installer completed successfully, and the Apps Script trigger list showed exactly one time-based sendCalendarNotifications trigger. Server configuration confirms enabled=true and recipient ranyakar@gmail.com. A real full-day test notification for Ran on 2026-12-01 was received in that Gmail inbox at 13:49 Israel time; the temporary mark was removed and server cleanup verified. No scheduler assignments were changed and no paid services were activated.


## Daily email update — 2026-12-06

Owner-authorized Google email is active. Immediate per-action emails were replaced at the user's request by one daily digest around 08:00 Asia/Jerusalem, first due 2026-12-07. Changes since the previous summary are grouped by employee and final date/shift; unchanged days send no email. Eleven digest tests pass. The daily trigger, server settings and real read-only query were verified; the first scheduled digest awaits its due time. Existing inbox transport was already verified.


## Shared staff directory — automatic one-way sync

The scheduler is the source of truth for employee names, row order and operational active status. Each successful scheduler edit atomically saves the employee and a minimal public projection in `calendarDirectory`. Both apps load the latest roster at sign-in and subscribe to Firestore realtime updates while open. No periodic job or paid server is needed. The directory is updated even when the calendar is closed; the next calendar opening reads it. Offline edits cannot claim a successful save. The calendar's administrator-only **רענון אנשי צוות** button explicitly re-reads the server; **ניהול הצוות בסידור** opens the source app.

Use the scheduler's up/down buttons to change row order, **הפוך ללא פעיל** to deactivate, and **הפעלה מחדש** to restore the same employee ID. Hard deletion is denied by server rules. Inactive staff are excluded from new generated assignments but existing shifts and imports are retained. Historical months show inactive rows when they contain availability or assignments. Renaming changes the display name for the same stable ID; it never moves records by row number or creates a replacement person. Changing only the roster neither marks the schedule dirty nor writes a schedule.

Calendar Google email bindings, login access, administrator roles and private profile details remain separate. New source employees appear without a login/email or elevated role; a calendar administrator must explicitly bind their Google email. Deactivating a regular employee in the scheduler immediately blocks calendar reads/writes while preserving their private account binding, notes and reports. Reactivating restores access only if the calendar account itself is enabled. An operationally inactive administrator retains management access to avoid administrative lockout. Scheduler operational roles such as אחראי/מפעיל do not confer calendar administrator rights.

The reverse flow remains the explicit monthly **העבר לסידור העבודה** action for availability only. Roster syncing never automatically imports reports or modifies assignments. No new mail triggers are created by roster changes; the existing 08:00 daily summary remains configured.

Security: verified legacy scheduler editors alone may write source employees and their matching public projection, in one atomic operation. Unpaired identity changes, hard deletion and private fields in the public directory are rejected. Calendar-only administrators can edit private login details but cannot rename, reorder or create source employees. Regular employees cannot read the raw scheduler employee collection.

Verification on 2026-12-06: 36 scheduler unit tests, 19 Firestore emulator integration tests, 11 daily-email tests and both production builds pass. Tests cover atomic rollback, realtime propagation without manual refresh, order, add/rename/deactivate/reactivate, preserved historical rows, generator exclusions, account isolation and unauthorized access. A transient emulator gRPC read failed once; the full rerun passed all 19 checks. The one-time production migration initialized order/active for 12 existing source IDs using the existing calendar order. Exact collection fingerprints confirmed all 12 saved schedules, calendar reports/actions/notes, private profiles/access and notification settings were unchanged. Existing source operational fields were preserved. Production staff were not renamed/deactivated for testing; mutation scenarios ran only in the emulator.


## Legacy URL redirect and compact employee cards

The old URL https://ranylabs.github.io/jrcc-shift-scheduler/ now automatically redirects to https://workflow-arangement.web.app/ using location.replace. Query parameters and fragments are preserved, the destination origin is fixed, and 404 entry points also redirect. A no-JavaScript fallback and a normal link remain available. GitHub Pages publishes only the static legacy-redirect directory; the full application remains on Firebase Hosting. The owner explicitly requested and authorized this redirect. Main contains only that narrow legacy-site update; the full application source remains in draft PR #1.

Employee cards now have one compact 62px summary row (about one third shorter). The primary details button covers its background, including blank space. Arrow and deactivate/reactivate buttons remain independent sibling controls above it; clicks inside the editor do not toggle the card. Expanded state is exposed to assistive technology, and the full details button supports keyboard activation. Touch action heights are preserved.

Verified on 2026-12-06: GitHub Pages workflow run 47655309304 succeeded; opening the old root URL in Chrome ended at the canonical Firebase app and showed a cloud connection. All 37 source tests pass (36 existing plus the redirect test), and the production build passes. Live desktop/mobile checks covered compact card geometry, empty-space hit targets, opening/closing and editing-field focus without saving. No staff statuses, schedule cells, account bindings, backend rules or notification settings were changed by this frontend update.

## PDF availability labels

PDF export hides the secondary imported constraint only when a morning/night shift is assigned, and removes the extra letter padding so the shift stays centered. Unassigned full-day ח remains visible at the configured size; partial ח·ב and ח·ל labels are omitted from PDF, including cells without assigned shifts. Normal screen labels remain unchanged and are restored after export. No export setting or new button is required.

Verified on 2026-12-06 with fictional local employees and the real ScheduleCell/CalendarGrid, html2canvas and jsPDF: assigned M/N secondary labels were hidden, full-day labels measured 16px and partial labels 8px, and normal labels returned to 16px after export. The exported PDF was rendered with Poppler and visually inspected. The production build passed. No live records or backend rules changed.

## Readable on-screen availability markers

Imported availability-only labels use regular 400 weight, including full-day ח. Partial ח·ב/ח·ל labels use 65% of the configured shift-letter size, bounded to 12–16px for on-screen readability. Secondary availability labels also use regular weight. Assigned shift typography is unchanged. PDF partial labels are hidden, including unassigned cells; secondary labels beside M/N remain hidden only during PDF export.

Verified in the existing fictional local preview at 22px/700 shift typography: normal partial labels 14.3px/400, full-day labels 22px/400, shifts 22px/700; PDF partial labels 11px/400 and secondary labels hidden. The production build passed and the frontend update was deployed. No records, backend rules or user theme preferences were modified.


PDF update verified on 2026-12-07: both standalone and secondary morning/night constraint labels are hidden in PDF mode, while assigned M/N shifts and unassigned full-day ח remain visible. The normal screen retains all availability labels. The production build passed, the frontend was deployed, and the existing fictional browser preview confirmed the visibility rules. No records or backend rules changed.


The scheduler no longer draws an orange conflict outline when a shift overlaps imported availability. The same neutral cell styling applies on screen, in PDF export and in print. Shift values, the small on-screen availability reminder and import/generator behavior are unchanged. Production build and generated CSS checks passed on 2026-12-07; no data or backend rules changed.


## Monthly submission deadline and optional automatic transfer — 2026-12-08

In the selected calendar month, administrators have a **מועד סגירה** control. Choose the last submission date and save, **נעילה עכשיו** to lock immediately, or **פתיחה לעובדים** to reopen. The selected date includes the entire day in Asia/Jerusalem (including daylight-saving changes), even if the device is abroad. A deadline may fall before the target month, e.g. 20 December for January. Settings are per month; a month without a policy remains open. No production month was locked during installation.

Employees keep read access. After closing, availability creation, modification, deletion and undo are rejected by Firestore security rules using request.time, including multi-month ranges and clients with an incorrect local clock. A quiet status banner and click notification name the deadline and ask the employee to contact the administrator. Managers always retain editing access. Private notes remain independent and available for contacting the manager.

The **העברה אוטומטית לסידור העבודה עם הסגירה** checkbox is optional and defaults off. The existing free Apps Script project runs transferClosedCalendarMonths every five minutes, independently of the unchanged daily email trigger. Expected transfer latency is around five minutes, subject to Google trigger delays, service availability and free quotas. Both apps may be closed. It transfers only the configured month, once per settings revision; reopen cancels pending transfer. Reopen and reclose (or save a changed deadline) creates a new revision. After a completed transfer, later administrator changes can still be sent with the existing manual button. The administrator sees pending, completed or retry status on the calendar.

Each transfer reads settings, ledger, monthly reports and shared identities in a Firestore transaction. It uses verbatim vendor copies of the scheduler's automaticAvailabilityMapping/buildAvailabilityImport engine, requires matching stable IDs and names, and excludes private notes, account emails and roles. Inactive staff with reports retain their IDs. The commit replaces only schedules/{month}.availabilityImport plus monthKey/updatedAt; schedule, scheduleMeta, dayEvents and other months are excluded from its update mask. Completion ledger and pendingTransfer=false commit atomically. Ambiguous commit responses are reconciled via the ledger, failed transfers stay pending for retry, and concurrent settings changes abort/retry. There are no synthetic production employee reports or test policies.

Collections: calendarMonthSettings/{YYYY-MM} is employee-readable/admin-writable with revision/timestamps/actor. calendarDeadlineTransfers/{month_revision} and calendarServerConfig/deadlineWorker are admin-readable/server-writable. Both new collections are excluded from the legacy scheduler wildcard. The scheduler rules copy mirrors the tested deployed rules.

Apps Script maintenance: run npm ci then npm run build:worker. To intentionally refresh the unchanged engine vendor files from a scheduler checkout, run node scripts/build-deadline-worker.js /path/to/jrcc-shift-scheduler. Add DeadlineImport.gs and DeadlineWorker.gs as separate script files in the existing notification project; keep its existing Code.gs, manifest, properties and daily trigger intact. Run installCalendarDeadlineTransfer once (it replaces only its own trigger), then verifyCalendarDeadlineTransfer for a read-only transaction/identity check. No additional scopes, Firebase Functions, paid services or cloud provisioning are needed. Do not add the build-entry .js or shared directory as additional Apps Script files.

Validation: 21 unit tests, 23 Firestore emulator integration tests and 40 scheduler tests pass; both production builds pass. Coverage includes Israel winter/summer/DST/leap/year boundaries, exact cutoff, server-side role isolation, admin bypass, private-note independence, atomic multi-month rejection, 366-day access limits, canonical import parity, full/morning/night blocks, empty snapshots, inactive identities, repeated/ambiguous commits and concurrent reopen/assignment edits. The real Apps Script REST transaction flow was exercised against the emulator with existing shifts, metadata and events unchanged. The live Apps Script owner transaction check succeeded with 12/12 shared staff identities and one new trigger; its daily 08:00 email trigger and cursor were preserved. Fictional-browser UI checks covered save/lock/reopen, admin editing while locked, employee denial/date notice, hidden admin controls and a 390px responsive dialog. A transient browser automation issue prevented the separate live admin sign-in check; no authentication code was changed.

After publishing, fresh cloud fingerprints matched before/after: December 2026's 184 assigned cells plus metadata/events: 1199468d1fdcff0698774ace6b1728db7332ab53bd9812c59c035306c7de07cf; January 2027's 124 cells plus metadata/events: 80046fb1e6875e9cb3501a645a4ef06742701a88ea3df77b41871de3df3fa9ff. These fresh baselines include the owner's intervening real edits. Existing on-screen marker styling, PDF/print behavior and manual transfer protocol were not altered.

Scheduler persistence additionally isolates ordinary assignment saves from imported availability, preventing a queued/retried shift save from overwriting a newer deadline import. Pending explicit file imports combined with shift edits retain both write intentions; explicit undo/redo/history restore keeps its existing whole-snapshot semantics. The direct handoff still awaits the same narrow availability-only save. CalendarGrid, ScheduleCell, import/generator engine and PDF/print CSS are unchanged.
