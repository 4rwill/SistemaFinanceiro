import { isCalendarDate } from './due-dates.js';

export const MAX_INSTALLMENTS = 36;
export const INSTALLMENT_PAYMENT_LOCK = 'Uma das faturas deste parcelamento já tem um pagamento registrado. A compra está protegida para preservar o histórico.';
export const cardClosingDay = card => Math.trunc(Math.min(31, Math.max(1, Number(card.closing) || 31)));

export function buildInstallments(value, count, date, card) {
  const total = Math.round(value * 100);
  if (!Number.isInteger(count) || count < 2 || count > MAX_INSTALLMENTS ||
      !Number.isSafeInteger(total) || total < count || !isCalendarDate(date)) return null;
  const [year, month, day] = date.split('-').map(Number);
  if (year < 1) return null;
  const first = year * 12 + month - 1 + Number(day > cardClosingDay(card));
  if (first + count - 1 >= 10000 * 12) return null;
  const base = Math.floor(total / count);
  const remainder = total % count;
  return Array.from({ length: count }, (_, index) => ({
    year: Math.floor((first + index) / 12), month: (first + index) % 12,
    number: index + 1, val: (base + Number(index < remainder)) / 100,
  }));
}

export function installmentSchedule(item) {
  const parts = item?.installments;
  if (!Array.isArray(parts) || parts.length < 2 || parts.length > MAX_INSTALLMENTS ||
      typeof item.date !== 'string' || !isCalendarDate(item.date)) return [];
  const [year, month] = item.date.split('-').map(Number);
  const purchasePeriod = year * 12 + month - 1;
  const valid = parts.every((part, index) => part && Number.isInteger(part.year) && part.year >= 1 && part.year <= 9999 &&
    Number.isInteger(part.month) && part.month >= 0 && part.month < 12 && part.number === index + 1 &&
    typeof part.val === 'number' && Number.isSafeInteger(Math.round(part.val * 100)) && Math.round(part.val * 100) > 0 &&
    part.year * 12 + part.month === parts[0].year * 12 + parts[0].month + index);
  const first = parts[0]?.year * 12 + parts[0]?.month;
  const total = valid && first >= purchasePeriod && first <= purchasePeriod + 1 &&
    parts.reduce((sum, part) => sum + Math.round(part.val * 100), 0);
  return total === Math.round(Number(item.val) * 100) ? parts : [];
}
