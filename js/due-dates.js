export function isCalendarDay(value) {
  return /^\d{1,2}$/.test(String(value)) && Number(value) >= 1 && Number(value) <= 31;
}

export function dueDateInMonth(year, monthIndex, day) {
  if (!isCalendarDay(day)) return null;
  const month = new Date(0);
  month.setUTCFullYear(year, monthIndex + 1, 0);
  const pad = value => String(value).padStart(2, '0');
  return `${String(month.getUTCFullYear()).padStart(4, '0')}-${pad(month.getUTCMonth() + 1)}-${pad(Math.min(Number(day), month.getUTCDate()))}`;
}

export function isCalendarDate(value) {
  const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!parts) return false;
  const [, year, month, day] = parts;
  return dueDateInMonth(Number(year), Number(month) - 1, day) === value;
}

export function cardInvoiceDueDate(card, year, monthIndex) {
  if (!isCalendarDay(card.dueDay)) return null;
  const closingDay = Math.min(31, Math.max(1, Number(card.closing) || 31));
  const dueMonth = monthIndex + (Number(card.dueDay) <= closingDay ? 1 : 0);
  return dueDateInMonth(year, dueMonth, card.dueDay);
}

export function formatDueDate(value) {
  return isCalendarDate(value) ? value.split('-').reverse().join('/') : '';
}
