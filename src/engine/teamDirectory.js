export function teamOrder(people) {
  return [...people].sort((a, b) => (a.order ?? 10000) - (b.order ?? 10000) || a.name.localeCompare(b.name, 'he') || a.id.localeCompare(b.id));
}

/** Public projection: never copy scheduler constraints, contacts or operational roles. */
export function teamIdentity(employee) {
  const name = String(employee.name || '').trim();
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(employee.id) || !name || name.length > 80 || !Number.isInteger(employee.order) || employee.order < 0 || employee.order > 10000) throw new Error('פרטי הצוות אינם תקינים.');
  return { id: employee.id, name, order: employee.order, active: employee.active !== false, removedAt: null };
}

export function visibleTeam(employees, schedule, availabilityImport) {
  return teamOrder(employees).filter(employee => employee.active !== false
    || Object.values(schedule || {}).some(day => { const cell = day[employee.id]; return !!(cell && typeof cell === 'object' ? cell.value : cell); })
    || Object.values(availabilityImport?.byDate || {}).some(day => day[employee.id]?.length));
}
