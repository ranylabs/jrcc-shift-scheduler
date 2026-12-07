import { SHIFT_CODES } from '../../engine/constants';
import { normalizeCellText } from '../../engine/textNormalize';

export default function ScheduleCell({ value, onClick, blockedShifts = [], label: accessibleLabel = '' }) {
  const normalizedValue = value ? normalizeCellText(value) : value;
  const variantValue = normalizedValue === 'ח' ? SHIFT_CODES.CONSTRAINT : normalizedValue;
  const label =
    normalizedValue === SHIFT_CODES.MORNING
      ? 'ב'
      : normalizedValue === SHIFT_CODES.NIGHT
      ? 'ל'
      : normalizedValue === SHIFT_CODES.CONSTRAINT
      ? 'X'
      : normalizedValue === 'ח'
      ? 'ח'
      : '';

  const unavailableLabel = blockedShifts.length === 2 ? 'ח' : blockedShifts.includes('M') ? 'ח·ב' : blockedShifts.includes('N') ? 'ח·ל' : '';
  const conflict = blockedShifts.includes(normalizedValue);
  const availabilityOnly = !label && !!unavailableLabel;
  const partialOnly = !label && blockedShifts.length === 1 && !!unavailableLabel;
  return (
    <button
      type="button"
      className={`schedule-cell schedule-cell--${variantValue || 'empty'}${unavailableLabel ? ' has-availability' : ''}${conflict ? ' has-availability-conflict' : ''}`}
      onClick={onClick}
      aria-label={`${accessibleLabel}${label ? `, שיבוץ ${label}` : ', ללא שיבוץ'}${unavailableLabel ? `, אי־זמינות ${unavailableLabel}` : ''}${conflict ? ', התנגשות עם השיבוץ' : ''}`}
      title={unavailableLabel ? `אי־זמינות: ${unavailableLabel}${conflict ? ' · השיבוץ הקיים נשמר ודורש בדיקה' : ''}` : undefined}
    >
      <span className={`schedule-cell__letter schedule-cell__letter--${variantValue || 'empty'}${availabilityOnly ? ' schedule-cell__letter--availability' : ''}${partialOnly ? ' schedule-cell__letter--partial-availability' : ''}`}>{label || unavailableLabel}</span>
      {unavailableLabel && label ? <span className={`availability-marker availability-marker--alongside${blockedShifts.length === 1 ? ' availability-marker--partial' : ''}`} aria-hidden="true">{unavailableLabel}</span> : null}
    </button>
  );
}
