# One-way availability import

Calendar: https://jrcc-team-calendar.web.app/

Scheduler: https://workflow-arangement.web.app/

Both are hosted in the existing Spark Firebase project without billing activation. Google authentication is still required; sending a message from a trusted page does not bypass the scheduler's allowlist.

## Workflow

1. Select a month in the calendar and click **העבר לסידור העבודה** as an administrator.
2. Sign in to the scheduler if needed. The selected month is applied automatically when identities match. The online calendar uses real scheduler employee IDs, so the existing team matches automatically.
3. The scheduler switches to the sent month, preserves conflicting assignments and flags them. Ambiguous identities open a review before any import. Unmatched/duplicate names require mapping or skipping; no employees are created automatically.
4. Import-only saves replace only the month's `availabilityImport` metadata and timestamps. Assignments, manual constraints, recurring restrictions, assignment metadata and events remain unchanged. Conflicts remain assigned and are flagged. An empty reviewed snapshot clears imported blocks only.

This is a manual one-way snapshot. Send again after editing the calendar. The receiver returns control acknowledgements only, never schedule data. Private notes, emails and profiles are excluded. File JSON/row CSV import is the fallback; the human-facing wide CSV is rejected.

## Trust and storage

The sender's target is the Firebase scheduler URL. The receiver accepts the exact hosted calendar origin and loopback 4173/4174 defaults. Configure additional exact origins with `VITE_CALENDAR_ORIGINS`. It validates opener identity, transfer nonce and payload schema. Transfer URLs contain no employee data. Popup blockers and opener isolation may require the file fallback.

Imported metadata participates in local history, month loading, Firestore snapshots and dirty detection. Only a pending import writes an availability-only payload; pre-existing broader edit/save behavior is retained. Generator and validator combine recurring restrictions with exact-date blocked shift codes. Night refers to its starting date.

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

Dates are Gregorian date-only strings. A night restriction belongs to the date the shift begins. Missing records mean **not reported**, not guaranteed availability. Preserve stable IDs when names change. The deployed online calendar uses the real scheduler IDs; unrelated source directories must still be reviewed and mapped.

## Row-based CSV contract

UTF-8 with a BOM, quoted fields and formula-neutralized text:

```csv
"employee_id","employee_name","employee_active","date","type","morning_unavailable","night_unavailable"
"source-employee-id","שם עובד/ת","true","2028-04-12","morning","true","false"
```

Only explicit unavailability records produce rows. Boolean strings are `true`/`false`; the importer should parse them strictly. A month with no records produces headers only. The directory for active employees without reports is available in the JSON export. Historical records of inactive/removed employees remain in exports for months containing their reports.

## Verification and status

27 scheduler tests and production build pass. Local browser QA validated CSV and mobile. The hosted calendar has 13 passing Firestore/rules integration tests and eleven daily-digest tests. Live Chrome verification completed on 2026-12-06 with explicit owner approval: Ran 2026-12-01 full day, Gershon 2026-12-02 morning only, and Moti 2026-12-03 night only transferred through the actual button, automatically matched real IDs and were applied to the cloud-connected scheduler. The existing Ran morning assignment remained assigned and was flagged as conflicting. A canonical SHA-256 signature of all 184 assigned cells, assignment metadata and day events was identical before import, after import and after cleanup: dbd5b74e2a88c731385492faad5854582a2032c876f7a9a7d75f2f4613c199f9. All temporary calendar marks and imported blocks were then cleared through the apps and verified absent by an authorized server read. Immutable audit/tombstone records are intentionally retained. Email authorization, installation and real inbox receipt have now been verified.

Source is retained on `codex/availability-import-20261206` and in https://github.com/ranylabs/jrcc-shift-scheduler/pull/1 . Main was not pushed after automatic approval review rejected that production-triggering action. The reviewed source was manually deployed to Firebase under the publication request.


## Direct transfer and marker correction — 2026-12-06

The live calendar button now applies the selected month automatically after scheduler authentication and cloud loading. Exact shared employee IDs and names are required for direct transfer. Unknown, ambiguous or changed identities open the reviewed mapping screen; file imports retain review. The receiver waits for the availability-only cloud save before acknowledging successful application. Only control acknowledgements return to the calendar. Existing assignments, metadata and events are preserved. Old reviewed mappings cannot override a shared ID.

The reported Alexa/Gershon and Tranto/Yasmin mismatch was visual overflow: an empty full-height assignment element pushed its following availability marker into the next row. Server identity mappings were correct. The primary marker now uses the existing scheduler shift-letter element and theme font size, weight and color. When a shift already exists, it stays prominent and a contained secondary marker shows the restriction. Conflict outlines survive the existing style resets. Mobile provides horizontal scrolling instead of shrinking the letters.

Verification: 27 scheduler tests, 54 local calendar tests and production builds pass. Live January 2027 transfer applied nine existing reports for Alexa and Tranto without a confirmation dialog, automatically switching from December when needed. DOM geometry and screenshots confirmed markers remain inside the correct employee cells with the user's 22px/600 scheduler theme. Partial-shift and conflict placement were checked locally with fictional staff; a 390px viewport preserved readable cells through horizontal scrolling. Server signature checks confirmed December's 184 assignments and January's empty assignment map, metadata and events stayed identical. No new live test entries were created.

Email notifications are active as of 2026-12-06 after the owner completed Google authorization. The installer completed successfully, and the Apps Script trigger list showed exactly one time-based sendCalendarNotifications trigger. Server configuration confirms enabled=true and recipient ranyakar@gmail.com. A real full-day test notification for Ran on 2026-12-01 was received in that Gmail inbox at 13:49 Israel time; the temporary mark was removed and server cleanup verified. No scheduler assignments were changed and no paid services were activated.


## Daily email update — 2026-12-06

Owner-authorized Google email is active. Immediate per-action emails were replaced at the user's request by one daily digest around 08:00 Asia/Jerusalem, first due 2026-12-07. Changes since the previous summary are grouped by employee and final date/shift; unchanged days send no email. Eleven digest tests pass. The daily trigger, server settings and real read-only query were verified; the first scheduled digest awaits its due time. Existing inbox transport was already verified.
