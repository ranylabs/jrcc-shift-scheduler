import { WEEKDAY_LABELS } from './constants.js';

function calendarDate(year, monthIndex, day = 1) {
  const date = new Date(2000, 0, 1, 12);
  date.setFullYear(year, monthIndex, day);
  return date;
}

export function getMonthMeta(monthKey) {
  const [year, month] = monthKey.split('-').map(Number);
  const daysInMonth = calendarDate(year, month, 0).getDate();

  const days = Array.from({ length: daysInMonth }, (_, index) => {
    const dayNumber = index + 1;
    const date = calendarDate(year, month - 1, dayNumber);
    const weekday = date.getDay();

    return {
      dayNumber,
      date: `${monthKey}-${String(dayNumber).padStart(2, '0')}`,
      weekday,
      weekdayLabel: WEEKDAY_LABELS[weekday],
      isWeekend: weekday === 6
    };
  });

  return { year, month, daysInMonth, days };
}

export function getCurrentMonthKey() {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function shiftMonth(monthKey, delta) {
  const [year, month] = monthKey.split('-').map(Number);
  const date = calendarDate(year, month - 1 + delta);
  const nextMonth = String(date.getMonth() + 1).padStart(2, '0');
  return `${String(date.getFullYear()).padStart(4, '0')}-${nextMonth}`;
}

export function formatMonthLabel(monthKey) {
  const [year, month] = monthKey.split('-').map(Number);
  const date = calendarDate(year, month - 1);
  return new Intl.DateTimeFormat('he-IL', {
    month: 'long',
    year: 'numeric'
  }).format(date);
}
