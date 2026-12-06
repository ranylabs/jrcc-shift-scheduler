import * as sdk from 'firebase/firestore';
import { isCloudDisabled, trackCloudListener } from './cloudMode';
import { db, isFirebaseConfigured } from './firebase';
import { createTeamStore } from './teamStore.js';

function store() {
  if (isCloudDisabled() || !isFirebaseConfigured || !db) throw new Error('עדכון צוות דורש חיבור פעיל לענן.');
  return createTeamStore(db, sdk);
}
export async function loadEmployeesOnce() { return store().load(); }
export function subscribeEmployees(onChange, onError) { return trackCloudListener(store().subscribe(onChange, onError)); }
export async function upsertEmployee(employee) { return store().save(employee); }
export async function moveEmployeeById(id, offset) { return store().move(id, offset); }
// Compatibility name for old callers: deactivation preserves every source record and assignment.
export async function deleteEmployeeById(id) { return store().save({ id, active: false }); }
