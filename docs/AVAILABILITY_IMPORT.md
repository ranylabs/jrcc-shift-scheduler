# One-way connection to jrcc-shift-scheduler

The companion scheduler change implements direct transfer and file import on an isolated feature branch. No deployment, cloud provisioning or real-data migration was performed. The live GitHub Pages app needs the reviewed change published before either import route works there.

## User workflow

1. Open the required month in the calendar and switch to administrator demo mode.
2. Click **העבר לסידור העבודה**. Keep the calendar tab open. The scheduler opens in a second tab; sign in there within three minutes.
3. The scheduler opens a preview automatically after its existing authentication and allowlist checks. Review employee mapping. Unique exact names and known mappings are suggested; unmatched or ambiguous employees require explicit mapping or skipping. Employees are never created automatically.
4. If the file/transfer month differs, explicitly switch to that month in the preview. Apply only after loading completes.
5. Click **החלת אי־הזמינות**. Assignments stay in place. Conflicting morning/night assignments receive a warning marker for manual resolution.

This is a user-triggered **one-way snapshot**. Receipt means the preview opened, not that the user applied it or that a cloud save completed. Calendar changes require sending again. The scheduler sends only receipt/error control messages back, never scheduling data. Nothing writes back to the calendar.

Fallback: calendar **ייצוא → לסידור עבודה · CSV** or **נתונים מובנים · JSON**; scheduler **ייבוא אי־זמינות → בחירת קובץ**. The wide monthly table CSV is for human use and is deliberately rejected by the importer.

## Hosting and trust configuration

- Calendar target is `SCHEDULER_URL` in `src/transfer.js`: `https://ranylabs.github.io/jrcc-shift-scheduler/`.
- Scheduler receiver accepts exact local calendar origins `http://127.0.0.1:4173`, `http://127.0.0.1:4174` and their `localhost` equivalents. Other ports require configuration.
- For a future hosted calendar, set scheduler build variable `VITE_CALENDAR_ORIGINS` to its exact origin (comma-separated if necessary), then rebuild. This is a public origin allowlist, not a secret or an authentication replacement.
- The receiver requires the original opener window, trusted origin and per-transfer random nonce. Data travels only through `postMessage` with an explicit target origin, never through query parameters, shared storage or a cloud bypass. Query parameters contain only the nonce and source origin.
- Popup blockers, browser opener isolation and expired transfers can prevent direct transfer. Use file import in that case. Authentication and Firestore permissions remain the scheduler's existing responsibility.
- Only calendar administrators can start export/transfer. Phase 1 roles are mock local authorization; use no real private data.

## Preservation and replacement rules

Imported blocks are stored in a separate monthly `availabilityImport` namespace. They are not M/N assignments or manual full-day constraints. Reimport replaces only that namespace for the month, preserving schedule assignments, assignment metadata, manual constraints, recurring restrictions, employees and day events. It is idempotent for the same mapping/content. A valid empty snapshot explicitly clears prior imported blocks after review. Absence of a date is not an assertion of availability.

The generator and validator combine recurring restrictions with exact-date morning/night blocks, including generation fallback paths. Existing conflicting shifts remain visible and flagged. Undo/history, local persistence, monthly cloud loading and realtime snapshots include the imported namespace. An import-only cloud save writes only this namespace and timestamps, leaving concurrent schedule assignments untouched. Existing broader schedule-edit concurrency behavior is unchanged.

## Portable JSON contract

```json
{
  "format": "jrcc.availability",
  "version": 1,
  "month": "2028-04",
  "kind": "unavailability",
  "nightShiftDate": "start-date",
  "emptyDateMeaning": "not-reported",
  "employees": [
    { "id": "source-employee-id", "name": "שם עובד/ת", "active": true, "removed": false }
  ],
  "entries": [
    {
      "employeeId": "source-employee-id",
      "date": "2028-04-12",
      "type": "morning",
      "morningUnavailable": true,
      "nightUnavailable": false
    }
  ]
}
```

`type` has exactly three values:

| Type | Marker | Morning unavailable | Night unavailable |
| --- | --- | --- | --- |
| `full` | ח | true | true |
| `morning` | ח·ב | true | false |
| `night` | ח·ל | false | true |

Dates are Gregorian date-only strings. A night restriction belongs to the date the shift begins. Missing records mean **not reported**, not guaranteed availability. Preserve stable IDs when names change; IDs are specific to this app and cannot be assumed to equal the scheduler's IDs.

## Row-based CSV contract

UTF-8 with a BOM, quoted fields and formula-neutralized text:

```csv
"employee_id","employee_name","employee_active","date","type","morning_unavailable","night_unavailable"
"source-employee-id","שם עובד/ת","true","2028-04-12","morning","true","false"
```

Only explicit unavailability records produce rows. Boolean strings are `true`/`false`; the importer should parse them strictly. A month with no records produces headers only. The directory for active employees without reports is available in the JSON export. Historical records of inactive/removed employees remain in exports for months containing their reports.

## Verification

Calendar: 50 domain/transport tests and syntax checks. Scheduler: 23 parser, validation, reducer, generator, persistence and receiver tests; production Vite build passes. Local browser QA uses the actual sender, receiver, reducer and import UI with synthetic employees, without Firebase. It verifies cross-origin preview transfer, exact-date blocks, preserved M/N assignments, conflict warnings and a 390px mobile dialog. Authenticated cloud round trips and hosted browser policies still need staging verification after an authorized release.
