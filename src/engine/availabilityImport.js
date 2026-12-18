import { SHIFT_CODES } from './constants.js';
import { normalizeCellText } from './textNormalize.js';

export const MAX_AVAILABILITY_FILE_BYTES = 2 * 1024 * 1024;
export const SKIP_EMPLOYEE = '__skip__';
const TYPES = new Set(['full', 'morning', 'night']);
const RESERVED_IDS = new Set(['__proto__', 'prototype', 'constructor', SKIP_EMPLOYEE]);
const CSV_COLUMNS = ['employee_id', 'employee_name', 'employee_active', 'date', 'type', 'morning_unavailable', 'night_unavailable'];
const fail = message => { throw new Error(message); };
const validId = value => typeof value === 'string' && value.length > 0 && value.length <= 128 && !/[\u0000-\u001f]/.test(value) && !RESERVED_IDS.has(value);

export function isValidMonth(value) {
  return typeof value === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(value) && Number(value.slice(0, 4)) >= 1;
}
export function isValidDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || !isValidMonth(value.slice(0, 7))) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(2000, 0, 1, 12); date.setFullYear(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}
export function blockedCodes(type) {
  return type === 'full' ? [SHIFT_CODES.MORNING, SHIFT_CODES.NIGHT] : type === 'morning' ? [SHIFT_CODES.MORNING] : type === 'night' ? [SHIFT_CODES.NIGHT] : [];
}

export function normalizeAvailabilityPayload(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input) || input.format !== 'jrcc.availability' || input.version !== 1 || input.kind !== 'unavailability' || input.nightShiftDate !== 'start-date' || input.emptyDateMeaning !== 'not-reported') {
    fail('זה אינו קובץ אי־זמינות נתמך של JRCC Team Calendar.');
  }
  if (!isValidMonth(input.month)) fail('החודש בקובץ אינו תקין.');
  if (!Array.isArray(input.employees) || input.employees.length > 500 || !Array.isArray(input.entries) || input.entries.length > 16000) fail('גודל הנתונים בקובץ אינו תקין.');
  const ids = new Set();
  const employees = input.employees.map(employee => {
    if (!employee || !validId(employee.id) || ids.has(employee.id) || typeof employee.name !== 'string' || !employee.name.trim() || employee.name.length > 160) fail('רשימת העובדים בקובץ אינה תקינה או מכילה מזהה כפול.');
    ids.add(employee.id);
    return { id: employee.id, name: employee.name.trim(), active: employee.active !== false, removed: employee.removed === true };
  });
  const seen = new Set();
  const entries = input.entries.map(entry => {
    if (!entry || !ids.has(entry.employeeId) || !isValidDate(entry.date) || !entry.date.startsWith(`${input.month}-`) || !TYPES.has(entry.type)) fail('בקובץ יש תאריך, עובד או סוג אי־זמינות לא תקינים.');
    const key = `${entry.employeeId}:${entry.date}`;
    if (seen.has(key)) fail('בקובץ יש יותר מדיווח אחד לאותו עובד ולתאריך.');
    seen.add(key);
    const morning = entry.type === 'full' || entry.type === 'morning', night = entry.type === 'full' || entry.type === 'night';
    if (entry.morningUnavailable !== morning || entry.nightUnavailable !== night) fail('סוג אי־הזמינות אינו תואם לחסימת המשמרות בקובץ.');
    return { employeeId: entry.employeeId, date: entry.date, type: entry.type, morningUnavailable: morning, nightUnavailable: night };
  }).sort((a, b) => a.date.localeCompare(b.date) || a.employeeId.localeCompare(b.employeeId));
  return { format: 'jrcc.availability', version: 1, month: input.month, kind: 'unavailability', nightShiftDate: 'start-date', emptyDateMeaning: 'not-reported', employees, entries };
}

export function parseAvailabilityFile(text, { name = '', currentMonth } = {}) {
  if (typeof text !== 'string' || new TextEncoder().encode(text).length > MAX_AVAILABILITY_FILE_BYTES) fail('הקובץ גדול מדי. הגודל המרבי הוא 2MB.');
  const clean = text.replace(/^\uFEFF/, '').trim();
  if (name.toLowerCase().endsWith('.json') || clean.startsWith('{')) {
    let value; try { value = JSON.parse(clean); } catch { fail('לא ניתן לקרוא את קובץ ה־JSON.'); }
    return normalizeAvailabilityPayload(value);
  }
  const rows = parseCsv(clean);
  const header = rows.shift() || [];
  if (header.length !== CSV_COLUMNS.length || CSV_COLUMNS.some(column => !header.includes(column))) fail('יש לבחור ייצוא CSV לסידור עבודה, ולא את הטבלה החודשית.');
  const index = Object.fromEntries(header.map((column, at) => [column, at]));
  const employees = new Map(), entries = [];
  let month = null;
  for (const row of rows) {
    if (row.length !== header.length) fail('מספר העמודות בקובץ ה־CSV אינו תקין.');
    const get = column => row[index[column]], date = get('date'), id = get('employee_id');
    const asBool = column => { const value = get(column); if (!['true', 'false'].includes(value)) fail('ערך חסימת משמרת ב־CSV אינו תקין.'); return value === 'true'; };
    const name = get('employee_name'), active = asBool('employee_active');
    if (employees.has(id) && (employees.get(id).name !== name || employees.get(id).active !== active)) fail('פרטי עובד אינם עקביים בקובץ.');
    employees.set(id, { id, name, active, removed: false });
    month ??= date.slice(0, 7);
    entries.push({ employeeId: id, date, type: get('type'), morningUnavailable: asBool('morning_unavailable'), nightUnavailable: asBool('night_unavailable') });
  }
  return normalizeAvailabilityPayload({ format: 'jrcc.availability', version: 1, month: month || currentMonth, kind: 'unavailability', nightShiftDate: 'start-date', emptyDateMeaning: 'not-reported', employees: [...employees.values()], entries });
}

function parseCsv(text) {
  const rows = []; let row = [], cell = '', quoted = false, afterQuote = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (char === '"') { quoted = false; afterQuote = true; }
      else cell += char;
    } else if (char === '"') {
      if (cell || afterQuote) fail('מבנה CSV אינו תקין.');
      quoted = true;
    } else if (char === ',' || char === '\n' || char === '\r') {
      row.push(cell); cell = ''; afterQuote = false;
      if (char !== ',') { if (row.some(value => value !== '')) rows.push(row); row = []; if (char === '\r' && text[i + 1] === '\n') i++; }
    } else {
      if (afterQuote) fail('מבנה CSV אינו תקין.');
      cell += char;
    }
  }
  if (quoted) fail('בקובץ CSV חסר סוגר מרכאות.');
  if (cell || row.length || afterQuote) { row.push(cell); rows.push(row); }
  return rows;
}

export function suggestEmployeeMapping(payload, employees, previous = {}) {
  const used = new Set(payload.entries.map(entry => entry.employeeId)), mapping = {};
  for (const source of payload.employees.filter(employee => used.has(employee.id))) {
    const exact = employees.find(employee => employee.id === source.id);
    if (exact) { mapping[source.id] = exact.id; continue; }
    const stored = previous[source.id];
    if (employees.some(employee => employee.id === stored)) { mapping[source.id] = stored; continue; }
    const matches = employees.filter(employee => employee.name.trim() === source.name.trim());
    mapping[source.id] = matches.length === 1 ? matches[0].id : '';
  }
  return mapping;
}

/** Direct handoffs use shared identities only; ambiguous/file mappings still get a review. */
export function automaticAvailabilityMapping(rawPayload, employees) {
  const payload = normalizeAvailabilityPayload(rawPayload);
  const used = new Set(payload.entries.map(entry => entry.employeeId)), mapping = {};
  for (const source of payload.employees.filter(employee => used.has(employee.id))) {
    const matches = employees.filter(employee => employee.id === source.id);
    if (matches.length !== 1 || matches[0].name.trim() !== source.name.trim()) return null;
    mapping[source.id] = source.id;
  }
  return mapping;
}

export function buildAvailabilityImport(rawPayload, employees, mapping, monthKey) {
  const payload = normalizeAvailabilityPayload(rawPayload);
  if (payload.month !== monthKey) fail(`הקובץ לחודש ${payload.month}. יש לעבור לחודש זה לפני הייבוא.`);
  const targetIds = new Set(employees.map(employee => employee.id)), sourceIds = new Set(payload.entries.map(entry => entry.employeeId));
  const selected = new Set(), employeeMap = {};
  for (const id of [...sourceIds].sort()) {
    const target = mapping[id];
    if (target === SKIP_EMPLOYEE) continue;
    if (!validId(target) || !targetIds.has(target)) fail('יש להתאים את כל העובדים או לבחור במפורש לדלג עליהם.');
    if (selected.has(target)) fail('לא ניתן להתאים שני עובדים לאותו עובד בסידור.');
    selected.add(target); employeeMap[id] = target;
  }
  const byDate = {};
  for (const entry of payload.entries) {
    const targetId = employeeMap[entry.employeeId]; if (!targetId) continue;
    byDate[entry.date] ??= {}; byDate[entry.date][targetId] = blockedCodes(entry.type);
  }
  return { format: 'jrcc.availability-import', version: 1, month: monthKey, employeeMap, byDate };
}

export function normalizeStoredAvailability(value, monthKey, employees) {
  if (value == null) return null; // Old saved months have no imported availability.
  if (value.format !== 'jrcc.availability-import' || value.version !== 1 || value.month !== monthKey || !value.byDate || typeof value.byDate !== 'object' || Array.isArray(value.byDate)) fail('נתוני אי־הזמינות השמורים אינם תקינים.');
  const ids = new Set(employees.map(employee => employee.id));
  const byDate = {};
  for (const [date, day] of Object.entries(value.byDate)) {
    if (!isValidDate(date) || !date.startsWith(`${monthKey}-`) || !day || typeof day !== 'object' || Array.isArray(day)) fail('תאריך אי־זמינות שמור אינו תקין.');
    for (const [id, codes] of Object.entries(day)) {
      if (!validId(id) || !Array.isArray(codes) || codes.length === 0 || codes.some(code => !['M', 'N'].includes(code))) fail('חסימת משמרת שמורה אינה תקינה.');
      if (!ids.has(id)) continue;
      byDate[date] ??= {}; byDate[date][id] = ['M', 'N'].filter(code => codes.includes(code));
    }
  }
  const employeeMap = Object.fromEntries(Object.entries(value.employeeMap || {}).filter(([source, target]) => validId(source) && validId(target) && ids.has(target)));
  return { format: 'jrcc.availability-import', version: 1, month: monthKey, employeeMap, byDate };
}

export function getDateBlockedShifts(availabilityImport, date, employeeId) {
  return availabilityImport?.byDate?.[date]?.[employeeId] || [];
}
export function findAvailabilityConflicts(availabilityImport, schedule, employees) {
  const names = new Map(employees.map(employee => [employee.id, employee.name])), conflicts = [];
  for (const [date, day] of Object.entries(availabilityImport?.byDate || {})) {
    for (const [employeeId, blocked] of Object.entries(day)) {
      const raw = schedule?.[Number(date.slice(-2))]?.[employeeId];
      const assigned = normalizeCellText(raw && typeof raw === 'object' ? raw.value : raw || '');
      if (blocked.includes(assigned)) conflicts.push({ employeeId, name: names.get(employeeId) || employeeId, date, shift: assigned });
    }
  }
  return conflicts;
}
