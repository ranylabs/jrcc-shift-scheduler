import { useEffect, useMemo, useRef, useState } from 'react';
import { buildAvailabilityImport, findAvailabilityConflicts, MAX_AVAILABILITY_FILE_BYTES, normalizeAvailabilityPayload, parseAvailabilityFile, SKIP_EMPLOYEE, suggestEmployeeMapping } from '../../engine/availabilityImport';

export default function AvailabilityImportDialog({ open, onClose, state, busy = false, incoming = null, onImport, onMonthChange }) {
  const dialog = useRef(null), readToken = useRef(0);
  const [data, setData] = useState(null), [mapping, setMapping] = useState({});
  const [error, setError] = useState(''), [filename, setFilename] = useState(''), [reading, setReading] = useState(false);
  useEffect(() => {
    if (open) {
      setReading(false);
      setError(''); setFilename(incoming ? 'העברה מלוח הזמינות' : '');
      try {
        const payload = incoming ? normalizeAvailabilityPayload(incoming) : null;
        setData(payload); setMapping(payload ? suggestEmployeeMapping(payload, state.employees, state.availabilityImport?.employeeMap) : {});
      } catch (err) { setData(null); setError(err.message); }
      if (!dialog.current.open) dialog.current.showModal();
    } else if (dialog.current.open) dialog.current.close();
    return () => { readToken.current++; };
  }, [open, incoming]);

  const sourceEmployees = useMemo(() => {
    const used = new Set(data?.entries.map(entry => entry.employeeId));
    return data?.employees.filter(employee => used.has(employee.id)) || [];
  }, [data]);
  const preview = useMemo(() => {
    if (!data) return null;
    try {
      const imported = buildAvailabilityImport(data, state.employees, mapping, state.monthKey);
      const count = Object.values(imported.byDate).reduce((total, day) => total + Object.keys(day).length, 0);
      if (data.entries.length > 0 && count === 0) throw new Error('יש לבחור לפחות עובד אחד לייבוא.');
      return { imported, count, conflicts: findAvailabilityConflicts(imported, state.schedule, state.employees) };
    } catch (err) { return { error: err.message }; }
  }, [data, mapping, state]);
  async function readFile(file) {
    const token = ++readToken.current;
    setData(null); setError(''); setReading(true); setFilename(file?.name || '');
    try {
      if (!file || file.size > MAX_AVAILABILITY_FILE_BYTES) throw new Error('יש לבחור קובץ JSON או CSV עד 2MB.');
      const text = await file.text();
      if (token !== readToken.current) return;
      const payload = parseAvailabilityFile(text, { name: file.name, currentMonth: state.monthKey });
      setData(payload); setMapping(suggestEmployeeMapping(payload, state.employees, state.availabilityImport?.employeeMap));
    } catch (err) { if (token === readToken.current) setError(err.message); }
    finally { if (token === readToken.current) setReading(false); }
  }
  const included = data?.entries.filter(entry => mapping[entry.employeeId] && mapping[entry.employeeId] !== SKIP_EMPLOYEE) || [];
  const conflicting = new Set(preview?.conflicts?.map(item => `${item.date}:${item.employeeId}`));
  return (
    <dialog ref={dialog} className="availability-import no-print" aria-labelledby="availability-import-title" onCancel={onClose}>
      <div className="availability-import__heading"><div><h2 id="availability-import-title">ייבוא אי־זמינות</h2><p>מלוח הזמינות לסידור העבודה · שיבוצים קיימים נשארים ללא שינוי</p></div><button type="button" className="availability-import__close" onClick={onClose} aria-label="סגירת הייבוא">×</button></div>
      <label className="availability-import__file">בחירת קובץ JSON או CSV<input key={open ? 'open' : 'closed'} type="file" accept=".json,.csv,application/json,text/csv" onChange={event => readFile(event.target.files?.[0])} /></label>
      {reading ? <p role="status">קורא את הקובץ…</p> : null}
      {data ? <>
        <p className="availability-import__summary">{filename} · חודש {data.month} · {data.entries.length} דיווחים</p>
        {data.month !== state.monthKey ? <div className="availability-import__notice">החודש הפעיל הוא {state.monthKey}. <button type="button" onClick={() => onMonthChange(data.month)}>מעבר לחודש {data.month}</button></div> : null}
        {sourceEmployees.length ? <div className="availability-import__mapping"><h3>התאמת עובדים</h3><p>בדקו את ההתאמה לפני החלה. עובדים שלא הותאמו לא ייווצרו אוטומטית.</p>{sourceEmployees.map(source => <label key={source.id}><span>{source.name}{!source.active ? ' · לא פעיל/ה במקור' : ''}</span><select value={mapping[source.id] || ''} onChange={event => setMapping(current => ({ ...current, [source.id]: event.target.value }))} aria-label={`התאמת ${source.name}`}><option value="">בחירת עובד/ת בסידור</option><option value={SKIP_EMPLOYEE}>דלג על עובד/ת זה/זו</option>{state.employees.map(employee => <option key={employee.id} value={employee.id}>{employee.name}</option>)}</select></label>)}</div> : null}
        {preview && !preview.error ? <>
          <div className="availability-import__notice">{preview.count} דיווחים יוחלו. הייבוא מחליף רק אי־זמינות שיובאה בעבר לחודש זה; הוא שומר שיבוצים, אילוצים ידניים והגבלות קבועות.{preview.count === 0 ? ' הקובץ ריק ולכן החסימות שיובאו בעבר לחודש זה ינוקו.' : ''}</div>
          {preview.conflicts.length ? <div className="availability-import__conflicts" role="status"><strong>{preview.conflicts.length} שיבוצים קיימים מתנגשים באי־זמינות.</strong> הם יישמרו ויסומנו לבדיקה.{preview.conflicts.slice(0, 20).map(conflict => <div key={`${conflict.date}:${conflict.employeeId}`}>{conflict.name} · {conflict.date} · {conflict.shift === 'M' ? 'בוקר' : 'לילה'}</div>)}</div> : null}
          <div className="availability-import__table"><table><caption>תצוגה מקדימה{included.length > 100 ? ' · 100 הדיווחים הראשונים' : ''}</caption><thead><tr><th>עובד/ת בסידור</th><th>תאריך</th><th>בוקר</th><th>לילה</th></tr></thead><tbody>{included.slice(0, 100).map(entry => <tr key={`${entry.employeeId}:${entry.date}`} className={conflicting.has(`${entry.date}:${mapping[entry.employeeId]}`) ? 'has-conflict' : ''}><td>{state.employees.find(employee => employee.id === mapping[entry.employeeId])?.name}</td><td dir="ltr">{entry.date}</td><td>{entry.morningUnavailable ? 'חסום' : '—'}</td><td>{entry.nightUnavailable ? 'חסום' : '—'}</td></tr>)}</tbody></table></div>
        </> : null}
      </> : null}
      {error || preview?.error ? <p className="availability-import__error" role="alert">{error || preview.error}</p> : null}
      {busy ? <p role="status">ממתין לטעינת החודש והעובדים…</p> : null}
      <div className="availability-import__actions"><button type="button" disabled={busy || reading || !preview || !!preview.error} onClick={() => { try { onImport(data, mapping); } catch (err) { setError(err.message); } }}>החלת אי־הזמינות</button><button type="button" onClick={onClose}>ביטול</button></div>
    </dialog>
  );
}
