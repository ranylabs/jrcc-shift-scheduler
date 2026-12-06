# One-way availability import

Calendar: https://jrcc-team-calendar.web.app/

Scheduler: https://workflow-arangement.web.app/

Both are hosted in the existing Spark Firebase project without billing activation. Google authentication is still required; sending a message from a trusted page does not bypass the scheduler's allowlist.

## Workflow

1. Select a month in the calendar and click **העבר לסידור העבודה** as an administrator.
2. Sign in to the scheduler if needed. Its preview opens with the selected month only. The online calendar uses real scheduler employee IDs, so the existing team matches automatically.
3. Review conflicts and employee matches, then explicitly apply. A different month requires an explicit month switch. Unmatched/duplicate names require mapping or skipping; no employees are created automatically.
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

23 scheduler tests and production build pass. Local browser QA validated CSV and mobile. The hosted calendar has 13 passing Firestore/rules integration tests and five mail-worker tests. Live Chrome verification completed on 2026-12-06 with explicit owner approval: Ran 2026-12-01 full day, Gershon 2026-12-02 morning only, and Moti 2026-12-03 night only transferred through the actual button, automatically matched real IDs and were applied to the cloud-connected scheduler. The existing Ran morning assignment remained assigned and was flagged as conflicting. A canonical SHA-256 signature of all 184 assigned cells, assignment metadata and day events was identical before import, after import and after cleanup: dbd5b74e2a88c731385492faad5854582a2032c876f7a9a7d75f2f4613c199f9. All temporary calendar marks and imported blocks were then cleared through the apps and verified absent by an authorized server read. Immutable audit/tombstone records are intentionally retained. Email authorization and a real email receipt remain pending.

Source is retained on `codex/availability-import-20261206` and in https://github.com/ranylabs/jrcc-shift-scheduler/pull/1 . Main was not pushed after automatic approval review rejected that production-triggering action. The reviewed source was manually deployed to Firebase under the publication request.
