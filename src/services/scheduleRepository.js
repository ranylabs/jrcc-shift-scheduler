import { doc, getDoc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import { disableCloud, isCloudDisabled, trackCloudListener } from './cloudMode';
import { db, isFirebaseConfigured } from './firebase';

const COLLECTION = 'schedules';

export async function saveScheduleByMonth(monthKey, payload) {
  if (isCloudDisabled()) {
    return;
  }

  assertFirebase();

  const ref = doc(db, COLLECTION, monthKey);
  const write = { monthKey, ...payload, updatedAt: serverTimestamp() };

  try {
    await setDoc(
      ref,
      write,
      // Replace complete top-level maps, including a now-empty imported snapshot.
      { mergeFields: Object.keys(write) }
    );
  } catch (error) {
    if (handleCloudDisableError(error)) {
      return;
    }

    throw error;
  }
}

export function saveAvailabilityByMonth(monthKey, availabilityImport) {
  // Explicitly excludes schedule/scheduleMeta/dayEvents; remote assignments are never touched.
  return saveScheduleByMonth(monthKey, { availabilityImport });
}

export async function loadScheduleByMonth(monthKey) {
  if (isCloudDisabled()) {
    return null;
  }

  assertFirebase();

  const ref = doc(db, COLLECTION, monthKey);

  try {
    const snapshot = await getDoc(ref);
    if (!snapshot.exists()) {
      return null;
    }

    const data = snapshot.data();
    return {
      monthKey,
      schedule: data.schedule ?? {},
      scheduleMeta: data.scheduleMeta ?? {},
      dayEvents: data.dayEvents ?? {},
      availabilityImport: data.availabilityImport ?? null
    };
  } catch (error) {
    if (handleCloudDisableError(error)) {
      return null;
    }

    throw error;
  }
}

export function subscribeScheduleByMonth(monthKey, onUpdate, onError) {
  if (isCloudDisabled()) {
    onUpdate(null);
    return () => {};
  }

  try {
    assertFirebase();

    const ref = doc(db, COLLECTION, monthKey);
    const unsubscribe = onSnapshot(
      ref,
      (snapshot) => {
        if (!snapshot.exists()) {
          onUpdate(null);
          return;
        }

        const data = snapshot.data();
        onUpdate({
          monthKey,
          schedule: data.schedule ?? {},
          scheduleMeta: data.scheduleMeta ?? {},
          dayEvents: data.dayEvents ?? {},
          availabilityImport: data.availabilityImport ?? null
        });
      },
      (error) => {
        if (handleCloudDisableError(error)) {
          onUpdate(null);
          return;
        }

        if (onError) {
          onError(error);
        }
      }
    );

    return trackCloudListener(unsubscribe);
  } catch (error) {
    if (onError) {
      onError(error);
    }
    return () => {};
  }
}

function assertFirebase() {
  if (!isFirebaseConfigured || !db) {
    throw new Error('פיירבייס לא מוגדר. יש למלא משתני VITE_FIREBASE בסביבת העבודה.');
  }
}

function handleCloudDisableError(error) {
  const code = String(error?.code ?? '').toLowerCase();
  const message = String(error?.message ?? '').toLowerCase();

  if (
    code.includes('resource-exhausted') ||
    message.includes('resource_exhausted') ||
    message.includes('resource-exhausted') ||
    message.includes('quota exceeded')
  ) {
    disableCloud('quota reached');
    return true;
  }

  if (
    code.includes('permission-denied') ||
    message.includes('permission-denied') ||
    message.includes('permission denied')
  ) {
    disableCloud('permission denied');
    return true;
  }

  return false;
}
