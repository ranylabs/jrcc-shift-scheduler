/** Ordinary assignment edits must never write a stale imported-availability snapshot back. */
export function hasAvailabilityWrite(token = '') {
  return token.startsWith('availability:') || token.startsWith('schedule:availability:');
}

export function assignmentWritePayload(save) {
  return { schedule: save.schedule, scheduleMeta: save.scheduleMeta, dayEvents: save.dayEvents,
    ...(hasAvailabilityWrite(save.dirtyToken) ? { availabilityImport: save.availabilityImport } : {}) };
}
