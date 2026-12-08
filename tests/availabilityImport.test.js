import test from 'node:test';
import assert from 'node:assert/strict';
import { automaticAvailabilityMapping, buildAvailabilityImport, findAvailabilityConflicts, getDateBlockedShifts, isValidDate, normalizeAvailabilityPayload, normalizeStoredAvailability, parseAvailabilityFile, SKIP_EMPLOYEE, suggestEmployeeMapping } from '../src/engine/availabilityImport.js';
import { createInitialState, scheduleReducer, markScheduleDirty, getScheduleDirtyToken, clearScheduleDirty } from '../src/state/scheduleState.js';
import { generateSchedule } from '../src/engine/generator.js';
import { validateSchedule } from '../src/engine/validation.js';
import { isEmployeeUnavailableForShift } from '../src/engine/employeeAvailability.js';
import { getMonthMeta } from '../src/engine/dateUtils.js';

const people = [{ id: 'target-a', name: 'מאיה כהן', role: 'אחראי', targetShifts: 100, maxMorningShifts: 100, maxNightShifts: 100, unavailableWeekdays: [], unavailableShiftsByWeekday: {} }, { id: 'target-b', name: 'דוד לוי', role: 'מפעיל', targetShifts: 100, maxMorningShifts: 100, maxNightShifts: 100 }];
function payload(entries = [{ employeeId: 'source-a', date: '2028-04-12', type: 'morning', morningUnavailable: true, nightUnavailable: false }]) {
  return { format: 'jrcc.availability', version: 1, month: '2028-04', kind: 'unavailability', nightShiftDate: 'start-date', emptyDateMeaning: 'not-reported', employees: [{ id: 'source-a', name: 'מאיה כהן', active: true, removed: false }], entries };
}
const mapping = { 'source-a': 'target-a' };
function state() {
  const initial = createInitialState('2028-04');
  initial.employees = structuredClone(people);
  initial.schedule = { 12: { 'target-a': 'M', 'target-b': 'N' } };
  initial.scheduleMeta = { 12: { 'target-a': 'manual', 'target-b': 'generated' } };
  initial.dayEvents = { 12: { label: 'תרגיל', symbol: 'ת', color: '#ffffff' } };
  return initial;
}

test('parses JSON exported by the calendar, strips unrelated private fields', () => {
  const data = { ...payload(), privateNotes: ['secret'], employees: [{ ...payload().employees[0], email: 'private@example.test' }] };
  const parsed = parseAvailabilityFile('\uFEFF' + JSON.stringify(data), { name: 'calendar.json' });
  assert.equal(parsed.month, '2028-04'); assert.equal(parsed.employees[0].email, undefined); assert.equal(parsed.privateNotes, undefined);
});
test('all three types produce the exact blocked shift codes', () => {
  const data = payload(['full', 'morning', 'night'].map((type, index) => ({ employeeId: 'source-a', date: `2028-04-${12 + index}`, type, morningUnavailable: type !== 'night', nightUnavailable: type !== 'morning' })));
  const imported = buildAvailabilityImport(data, people, mapping, '2028-04');
  assert.deepEqual(imported.byDate['2028-04-12']['target-a'], ['M', 'N']);
  assert.deepEqual(imported.byDate['2028-04-13']['target-a'], ['M']);
  assert.deepEqual(imported.byDate['2028-04-14']['target-a'], ['N']);
});
test('CSV parser handles quoted Hebrew, escaped quotes and BOM', () => {
  const csv = '\uFEFF"employee_id","employee_name","employee_active","date","type","morning_unavailable","night_unavailable"\r\n"source-a","מאיה, ""כהן""","true","2028-04-12","night","false","true"';
  const data = parseAvailabilityFile(csv, { name: 'calendar.csv' });
  assert.equal(data.employees[0].name, 'מאיה, "כהן"'); assert.equal(data.entries[0].type, 'night');
});
test('empty CSV is explicitly scoped to the active month', () => {
  const header = 'employee_id,employee_name,employee_active,date,type,morning_unavailable,night_unavailable';
  assert.equal(parseAvailabilityFile(header, { currentMonth: '2028-04' }).entries.length, 0);
  assert.throws(() => parseAvailabilityFile(header));
});
test('rejects monthly wide CSV and malformed CSV', () => {
  assert.throws(() => parseAvailabilityFile('שם עובד/ת,2028-04-01\nמאיה,ח'), /טבלה החודשית/);
  assert.throws(() => parseAvailabilityFile('"unfinished'));
});
test('rejects invalid schema, flags, dates, duplicates and prototype-like IDs', () => {
  const bad = [
    { ...payload(), version: 2 }, { ...payload(), kind: 'schedule' }, { ...payload(), nightShiftDate: 'end-date' },
    payload([{ ...payload().entries[0], date: '2028-04-31' }]), payload([{ ...payload().entries[0], date: '2028-05-01' }]),
    payload([{ ...payload().entries[0], morningUnavailable: false }]), payload([{ ...payload().entries[0], type: 'vacation' }]),
    payload([payload().entries[0], payload().entries[0]]), { ...payload(), employees: [{ id: '__proto__', name: 'bad' }] }
  ];
  bad.forEach(data => assert.throws(() => normalizeAvailabilityPayload(data)));
});
test('leap days and years below 100 retain exact date-only meaning', () => {
  assert.ok(isValidDate('2028-02-29')); assert.ok(!isValidDate('2100-02-29')); assert.ok(isValidDate('2000-02-29'));
  assert.ok(isValidDate('0009-02-03')); assert.ok(!isValidDate('0000-01-01'));
  assert.equal(getMonthMeta('0009-02').days[2].date, '0009-02-03');
});
test('rejects oversized files before parsing', () => { assert.throws(() => parseAvailabilityFile('x'.repeat(2 * 1024 * 1024 + 1)), /גדול/); });
test('mapping suggests only exact IDs or unique names, and retains reviewed mappings', () => {
  assert.equal(suggestEmployeeMapping(payload(), people)['source-a'], 'target-a');
  assert.equal(suggestEmployeeMapping(payload(), [...people, { ...people[0], id: 'other' }])['source-a'], '');
  assert.equal(suggestEmployeeMapping(payload(), people, { 'source-a': 'target-b' })['source-a'], 'target-b');
});
test('requires complete explicit mapping and prevents mapping two source employees to one target', () => {
  assert.throws(() => buildAvailabilityImport(payload(), people, {}, '2028-04'), /להתאים/);
  const data = payload(); data.employees.push({ id: 'source-b', name: 'אחר' }); data.entries.push({ ...data.entries[0], employeeId: 'source-b' });
  assert.throws(() => buildAvailabilityImport(data, people, { 'source-a': 'target-a', 'source-b': 'target-a' }, '2028-04'), /שני עובדים/);
  assert.deepEqual(buildAvailabilityImport(payload(), people, { 'source-a': SKIP_EMPLOYEE }, '2028-04').byDate, {});
});

test('shared employee identity overrides an old reviewed mapping to another row', () => {
  const data = payload(); data.employees[0].id = 'target-a'; data.entries[0].employeeId = 'target-a';
  assert.deepEqual(suggestEmployeeMapping(data, [...people].reverse(), { 'target-a': 'target-b' }), { 'target-a': 'target-a' });
});

test('direct transfer accepts shared identities independent of row order and rejects uncertain people', () => {
  const data = payload(); data.employees[0].id = 'target-a'; data.entries[0].employeeId = 'target-a';
  assert.deepEqual(automaticAvailabilityMapping(data, [...people].reverse()), { 'target-a': 'target-a' });
  assert.equal(automaticAvailabilityMapping(payload(), people), null);
  assert.equal(automaticAvailabilityMapping(data, [{ ...people[0], name: 'עובד אחר' }]), null);
  assert.equal(automaticAvailabilityMapping(data, [people[0], people[0]]), null);
  assert.deepEqual(automaticAvailabilityMapping(payload([]), people), {});
});
test('rejects wrong-month import without modifying the target', () => { assert.throws(() => buildAvailabilityImport(payload(), people, mapping, '2028-05'), /לעבור לחודש/); });
test('import preserves assignments, generated/manual metadata, recurring restrictions and day events', () => {
  const before = state(), original = structuredClone(before);
  before.employees[0].unavailableWeekdays = [2];
  const next = scheduleReducer(before, { type: 'IMPORT_AVAILABILITY', payload: { data: payload(), mapping } });
  assert.equal(next.schedule, before.schedule); assert.deepEqual(next.schedule, original.schedule);
  assert.equal(next.scheduleMeta, before.scheduleMeta); assert.equal(next.dayEvents, before.dayEvents); assert.equal(next.employees, before.employees);
  assert.deepEqual(next.employees[0].unavailableWeekdays, [2]);
  assert.deepEqual(next.availabilityImport.byDate['2028-04-12']['target-a'], ['M']);
});
test('reimport is idempotent; changed snapshots replace imported constraints only', () => {
  const action = { type: 'IMPORT_AVAILABILITY', payload: { data: payload(), mapping } };
  const first = scheduleReducer(state(), action); assert.equal(scheduleReducer(first, action), first);
  const cleared = scheduleReducer(first, { ...action, payload: { data: payload([]), mapping: {} } });
  assert.deepEqual(cleared.availabilityImport.byDate, {}); assert.equal(cleared.schedule, first.schedule);
});
test('reports a conflict while preserving existing assigned shift', () => {
  const before = state(), imported = buildAvailabilityImport(payload(), people, mapping, before.monthKey);
  const conflicts = findAvailabilityConflicts(imported, before.schedule, people);
  assert.deepEqual(conflicts.map(c => [c.date, c.shift]), [['2028-04-12', 'M']]);
  assert.equal(before.schedule[12]['target-a'], 'M');
  assert.ok(validateSchedule({ ...before, availabilityImport: imported }).dayIssues[12].some(issue => issue.includes('חסומה')));
});
test('partial blocks do not block the opposite shift or the same weekday next week', () => {
  const imported = buildAvailabilityImport(payload(), people, mapping, '2028-04'), employee = people[0];
  assert.ok(isEmployeeUnavailableForShift(employee, 3, 'M', getDateBlockedShifts(imported, '2028-04-12', employee.id)));
  assert.ok(!isEmployeeUnavailableForShift(employee, 3, 'N', getDateBlockedShifts(imported, '2028-04-12', employee.id)));
  assert.ok(!isEmployeeUnavailableForShift(employee, 3, 'M', getDateBlockedShifts(imported, '2028-04-19', employee.id)));
});
test('generator respects date restrictions including fallback while preserving existing shifts', () => {
  const before = state(); before.employees = [people[0]];
  before.schedule = Object.fromEntries(getMonthMeta('2028-04').days.map(day => [day.dayNumber, { 'target-a': 'X' }]));
  before.schedule[12]['target-a'] = ''; before.schedule[13]['target-a'] = ''; before.schedule[19]['target-a'] = '';
  const data = payload([payload().entries[0], { ...payload().entries[0], date: '2028-04-13', type: 'full', nightUnavailable: true }]);
  const imported = buildAvailabilityImport(data, before.employees, mapping, before.monthKey);
  const generated = generateSchedule({ ...before, availabilityImport: imported });
  assert.equal(generated.schedule[12]['target-a'], 'N'); assert.equal(generated.schedule[13]['target-a'], '');
  assert.equal(generated.schedule[19]['target-a'], 'M'); assert.equal(generated.schedule[14]['target-a'], 'X');
});
test('saved import survives month loading, JSON history roundtrip and employee refresh', () => {
  const imported = scheduleReducer(state(), { type: 'IMPORT_AVAILABILITY', payload: { data: payload(), mapping } });
  const history = JSON.parse(JSON.stringify({ past: [state()], present: imported, future: [] }));
  const loaded = scheduleReducer(state(), { type: 'LOAD_MONTH', payload: history.present });
  assert.deepEqual(loaded.availabilityImport, imported.availabilityImport);
  const refreshed = scheduleReducer(loaded, { type: 'SET_EMPLOYEES', payload: people });
  assert.deepEqual(refreshed.availabilityImport, imported.availabilityImport);
  assert.equal(scheduleReducer(refreshed, { type: 'SET_MONTH', payload: '2028-05' }).availabilityImport, null);
});
test('old months without imported metadata stay compatible; invalid stored imports are rejected', () => {
  assert.equal(normalizeStoredAvailability(undefined, '2028-04', people), null);
  assert.throws(() => normalizeStoredAvailability({ format: 'bad' }, '2028-04', people));
});
test('availability-only persistence scope cannot be promoted accidentally by a repeated import', () => {
  const month = '2028-07';
  let token = markScheduleDirty(month, 'availability'); assert.ok(token.startsWith('availability:'));
  token = markScheduleDirty(month, 'availability'); assert.ok(token.startsWith('availability:'));
  token = markScheduleDirty(month, 'schedule'); assert.ok(token.startsWith('schedule:'));
  token = markScheduleDirty(month, 'availability'); assert.ok(token.startsWith('schedule:'));
  clearScheduleDirty(month, token); assert.equal(getScheduleDirtyToken(month), '');
});
