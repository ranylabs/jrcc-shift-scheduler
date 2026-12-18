# JRCC project context and conversation handoff

Prepared 2026-12-08 (Asia/Jerusalem). This is an implementation handoff, not a verbatim copy of the long desktop conversation. The owner requested moving both working applications and their maintenance context into Codex Cloud so follow-up work can continue from a phone with the desktop computer off. Do not change functional behavior merely to migrate the source or tooling.

## Live applications and source

| Application | Live URL | Repository / source branch |
|---|---|---|
| Team availability calendar | https://jrcc-team-calendar.web.app/ | private https://github.com/ranylabs/jrcc-team-calendar — main |
| Shift scheduler | https://workflow-arangement.web.app/ | https://github.com/ranylabs/jrcc-shift-scheduler — codex/availability-import-20261206 |
| Old scheduler entry | https://ranylabs.github.io/jrcc-shift-scheduler/ | scheduler main: fixed-origin redirect with query/hash and 404 fallback |

Firebase project: `workflow-arangement`, existing Spark plan. Both apps use the same Firestore and shared employee identities. Admin/notification recipient is the owner account already configured in protected server storage. Do not invent or rebind worker emails; manage those in the calendar's admin screen.

The scheduler full-app baseline before migration is `4d6565c`. Existing draft PR: https://github.com/ranylabs/jrcc-shift-scheduler/pull/1. `main` intentionally holds the legacy redirect and is not the full-app working branch. Do not merge the application over it as part of a routine fix.

## Product decisions from the conversation

- This calendar reports employee unavailability, not approved leave or shift assignments. All staff may view reports; employees may only create/edit/delete their own. Admin manages account emails/roles and all reports. Private notes are separated from public calendar storage and readable only by their author/admin.
- Hebrew, RTL spreadsheet, employee names sticky on the right and dates progress left. Entire month on desktop, horizontal scrolling on mobile, sticky top and bottom date/weekday rows. Weekday font enlarged; borders made clearer; logged-in employee row highlighted. No slogans or decorative marketing copy.
- Every reload opens the next calendar month, including December to January. Current-month button still returns to the real current month. Direct year/month selection has no arbitrary future cutoff.
- Each own-cell click cycles empty → full-day `ח` → morning `ח·ב` → night `ח·ל` → empty, saving directly with a short confirmation/undo. No per-cell dialog. A separate range control supports consecutive dates, and private notes have their own panel. Night dates always mean the night shift's start date. No paid-vacation category.
- Employees sign in with their allowlisted verified Google email. Adding a source employee does not automatically grant a calendar login. Roles and enforcement exist in Firestore rules, not only the UI.
- Scheduler is the staff directory source of truth: stable IDs, edited names, order, active status update live in the calendar. Calendar's private emails/access roles remain independent. Inactive staff stay in historical months with reports or assignments; reactivation keeps the ID/history. No hard deletion.
- The current team has 12 stable staff identities. One staff member was intentionally deactivated by the owner, and another spelling was intentionally edited. Never reset the roster to demonstration names or restore past activity states from documentation.

## One-way transfer contract — preserve exactly

Calendar transfers only the displayed/selected month. JSON export format `jrcc.availability`, version 1, contains employee IDs/names and full/morning/night reports; no private notes or account details. Scheduler stores canonical `jrcc.availability-import` in `schedules/{YYYY-MM}.availabilityImport` using blocked codes M/N.

Direct button handoff uses a trusted origin/opener and nonce. Exact stable ID + current source name enables automatic application after authentication and cloud loading. Unknown identities/file imports retain review; never guess from row order or similar names. Acknowledgement is sent only after the narrow cloud save succeeds. Reimport replaces only previous imported blocks, including clearing an empty monthly snapshot. Assigned shifts, metadata, events and other months remain intact.

Ordinary scheduler assignment saves intentionally omit imported availability, protecting newer background imports from stale queued/retried saves. Pending explicit imports combined with assignment edits retain both write intentions. Explicit history restore/undo/redo keeps the existing whole-snapshot semantics.

## Scheduler appearance and PDF rules — preserve exactly

- Imported full-day `ח` uses normal weight 400 at the configured size.
- Partial `ח·ב` / `ח·ל` on screen uses regular weight at 65% of shift size, bounded to 12–16px. Secondary reminders beside assigned shifts are small, regular weight and contained within the same employee/date cell.
- The assigned shift remains primary even if it overlaps availability. There is no orange conflict outline on screen, in PDF or in print. Conflict information remains in validation/accessible text and the generator still respects restrictions.
- PDF hides all partial-shift labels, even in otherwise empty cells. PDF also hides every secondary availability reminder beside a morning/night shift. Unassigned full-day `ח` stays visible. Normal screen labels return after export.
- Employee management cards are compact with full-surface details activation; arrow/active controls remain independent.

## Monthly submission deadline (latest feature)

Admin-only **מועד סגירה** controls the selected month: inclusive last date in Asia/Jerusalem, **נעילה עכשיו**, **פתיחה לעובדים**. Months without settings default open. Administrators always edit, including after cutoff. Workers retain viewing and may contact the manager through private notes; creating/editing/deleting/undoing availability after cutoff is blocked by server request.time. A muted status/banner/toast displays the date and asks them to contact the manager. Client clock or hidden UI cannot bypass the backend.

`calendarMonthSettings/{month}` records mode open/deadline/locked, date, closesAt Timestamp, opt-in autoTransfer, pendingTransfer, revision and server timestamp/actor. Admin updates increment revision. Ledger `calendarDeadlineTransfers/{month_revision}` is admin-read/server-write only. New collections are excluded from the scheduler's legacy wildcard.

Auto-transfer checkbox defaults off. Independent free Apps Script `transferClosedCalendarMonths` trigger checks every five minutes; an eligible closed revision is transferred once. Settings, reports, shared identities and completion ledger are read in one transaction. Its masked commit changes only availabilityImport/monthKey/updatedAt, writes completion ledger and clears pendingTransfer atomically. Lost responses/retries are idempotent. Unknown identity fails without changing the scheduler. Reopening cancels pending transfer; reclose/new settings revision can schedule another. Later admin edits after completion can use the existing manual button. Google trigger delays/quota can affect latency. No production month was configured/locked during installation.

## Email and server worker

Existing owner-auth Apps Script project: `JRCC Team Calendar Notifications`, ID `1ycI5stL1At6S40LHqVhNnBCbDjhBF-_-w6jFota3Ao6qknb9KYCpvRPx`. It remains in Google, independent of the local computer.

Daily digest around 08:00 Israel time collapses all changes since the previous summary; no mail on unchanged days. Never re-enable one-email-per-cell. Mail delivery has cursor, daily ledger, uncertain-outcome handling and quota controls. Its existing Code.gs and properties were preserved when the independent deadline worker was added. Current installation has exactly two time triggers; deadline verification read all 12 staff identities transactionally and periodic execution showed 0% errors.

Server source is in apps-script/Code.gs, DeadlineWorker.gs and generated DeadlineImport.gs. `apps-script/shared/` is a verbatim vendor copy of the scheduler's import engine, constants and text normalization; regenerate with npm run build:worker, or explicitly refresh from the scheduler checkout with the build script's optional argument. Do not upload build-entry .js/shared copies as additional Apps Script files. Do not invoke the mail installer while maintaining deadline transfer.

## Validation and data-safety evidence

Latest feature: 21 calendar/worker/digest unit tests, 23 Firestore emulator integration tests, 40 scheduler tests and both builds passed. Fictional browser tests covered admin save/lock/reopen, admin editing while locked, hidden admin controls, employee denial/date text and a 390px responsive dialog. Real worker REST transactions were exercised against the emulator, including correct full/morning/night blocks and idempotence.

Read-only before/after production fingerprints for assignments + assignment metadata + day events on 2026-12-08 matched:
- December 2026: 184 assigned cells, SHA256 `1199468d1fdcff0698774ace6b1728db7332ab53bd9812c59c035306c7de07cf`.
- January 2027: 124 assigned cells, SHA256 `80046fb1e6875e9cb3501a645a4ef06742701a88ea3df77b41871de3df3fa9ff`.

These are dated evidence, not reset targets: real users continue editing production. Capture a fresh baseline for any future authorized live transfer check. Earlier explicitly approved temporary test reports were removed; immutable audit/tombstones were retained. Do not repeat those real-employee tests without authorization. This cloud migration must not create a Hosting release, edit production records or alter functional app code.

## Owner communication preferences

Speak Hebrew plainly. Execute authorized work, test it, report concrete results and avoid repeated confirmation loops. Keep the working interfaces simple. Never enable paid services just to make an integration easier. If a cloud UI requires a personal approval/login, finish all independent preparation first and explain the exact remaining step.
