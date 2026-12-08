import { teamIdentity, teamOrder } from '../engine/teamDirectory.js';

/** Inject Firestore primitives so the atomic source/projection contract can be tested directly. */
export function createTeamStore(db, sdk) {
  const { collection, doc, getDocs, onSnapshot, runTransaction } = sdk;
  const list = snapshot => teamOrder(snapshot.docs.map(item => ({ ...item.data(), id: item.id })));
  const savePair = (tx, person) => {
    const identity = teamIdentity(person);
    tx.set(doc(db, 'employees', person.id), { ...person, ...identity, removedAt: null });
    tx.set(doc(db, 'calendarDirectory', person.id), identity);
    return person;
  };
  return {
    async load() { return list(await getDocs(collection(db, 'employees'))); },
    subscribe(onChange, onError) { return onSnapshot(collection(db, 'employees'), snapshot => onChange(list(snapshot)), onError); },
    async save(updates) {
      const ordered = updates.create ? await this.load() : [];
      return runTransaction(db, async tx => {
        const ref = doc(db, 'employees', updates.id), before = await tx.get(ref);
        if (updates.create && before.exists()) throw new Error('מזהה העובד/ת כבר קיים.');
        if (!updates.create && !before.exists()) throw new Error('העובד/ת לא נמצאו. רעננו את הצוות.');
        const { create, ...fields } = updates;
        const person = { ...(before.exists() ? before.data() : {}), ...fields, id: updates.id };
        person.active = person.active !== false;
        person.order ??= Math.max(-1, ...ordered.map(item => item.order ?? -1)) + 1;
        person.name = String(person.name || '').trim();
        return savePair(tx, person);
      });
    },
    async move(id, offset) {
      if (![1, -1].includes(offset)) throw new Error('כיוון ההזזה אינו תקין.');
      const ordered = await this.load(), at = ordered.findIndex(person => person.id === id), other = ordered[at + offset];
      if (at < 0 || !other) throw new Error('לא ניתן להזיז מעבר לגבולות הרשימה.');
      return runTransaction(db, async tx => {
        const left = await tx.get(doc(db, 'employees', id)), right = await tx.get(doc(db, 'employees', other.id));
        if (!left.exists() || !right.exists() || left.data().order !== ordered[at].order || right.data().order !== other.order) throw new Error('סדר הצוות השתנה. נסו שוב.');
        savePair(tx, { ...left.data(), id, order: right.data().order });
        savePair(tx, { ...right.data(), id: other.id, order: left.data().order });
      });
    }
  };
}
