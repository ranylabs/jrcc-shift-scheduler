import { MAX_AVAILABILITY_FILE_BYTES, normalizeAvailabilityPayload } from '../engine/availabilityImport.js';

const LOCAL_CALENDARS = ['https://jrcc-team-calendar.web.app', 'http://127.0.0.1:4173', 'http://127.0.0.1:4174', 'http://localhost:4173', 'http://localhost:4174'];

export function calendarOrigins(configured = '') {
  return new Set([...LOCAL_CALENDARS, ...configured.split(',').map(value => value.trim()).filter(Boolean)].map(value => {
    try { return new URL(value).origin; } catch { return ''; }
  }).filter(origin => origin && origin !== 'null'));
}

/** Only control acknowledgements travel back. No schedule or employee data leaves this app. */
export function listenForAvailabilityTransfer({ host = window, origins = calendarOrigins(import.meta.env?.VITE_CALENDAR_ORIGINS || ''), onReceive, onError = () => {} }) {
  const params = new URL(host.location.href).searchParams;
  const transferId = params.get('availabilityTransfer'), sourceOrigin = params.get('calendarOrigin');
  if (!host.opener || !/^[a-zA-Z0-9-]{16,80}$/.test(transferId || '') || !origins.has(sourceOrigin)) return () => {};
  let received = false;
  const sendReady = () => { if (!received) host.opener.postMessage({ type: 'jrcc.availability.ready', transferId }, sourceOrigin); };
  const receive = async event => {
    if (received || event.source !== host.opener || event.origin !== sourceOrigin || event.data?.type !== 'jrcc.availability.data' || event.data.transferId !== transferId) return;
    try {
      const raw = event.data.payload;
      if (new TextEncoder().encode(JSON.stringify(raw)).length > MAX_AVAILABILITY_FILE_BYTES) throw new Error('נתוני ההעברה גדולים מדי.');
      const payload = normalizeAvailabilityPayload(raw);
      received = true; host.clearInterval(timer);
      const result = await onReceive(payload);
      if (result === 'applied') host.opener.postMessage({ type: 'jrcc.availability.applied', transferId }, sourceOrigin);
      host.opener.postMessage({ type: 'jrcc.availability.received', transferId }, sourceOrigin);
    } catch (error) {
      onError(error.message);
      host.opener.postMessage({ type: 'jrcc.availability.error', transferId }, sourceOrigin);
    }
  };
  host.addEventListener('message', receive);
  const timer = host.setInterval(sendReady, 750);
  sendReady();
  return () => { host.clearInterval(timer); host.removeEventListener('message', receive); };
}
