// Cálculos puros. Valores são somados em centavos e retornados em reais.
import { cardInvoiceDueDate, dueDateInMonth, isCalendarDate } from './due-dates.js';
import { cardClosingDay, installmentSchedule } from './installments.js';

export const MONTHS = ['janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const cents = value => Number.isFinite(Number(value)) ? Math.round(Number(value) * 100) : 0;
const sum = rows => (rows || []).reduce((total, row) => total + cents(row.val), 0);
const cash = item => !item.method || item.method === 'debit';
const monthData = (data, year, index) => data.years?.[year]?.months?.[MONTHS[index]] || {};

export const isExternalInvoicePayment = item => item.invoicePayment?.affectsBalance === false;

export function monthlyTotals(month = {}) {
  const fixed = month.fixed || [], variable = month.variable || [];
  return {
    income: sum(month.income) / 100,
    cashExpenses: (sum(fixed.filter(item => item.paid)) +
      sum(variable.filter(item => cash(item) && !isExternalInvoicePayment(item)))) / 100,
    fixedPending: sum(fixed.filter(item => !item.paid)) / 100,
    creditPurchases: sum(variable.filter(item => !cash(item))) / 100,
  };
}

function isInvoicePayment(item) {
  if (!cash(item)) return false;
  if (item.invoicePayment) return true;
  const category = String(item.cat || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  return category === 'cartao de credito' && String(item.desc || '').startsWith('Pagamento Fatura ');
}

function paymentCard(item, cards) {
  if (!isInvoicePayment(item)) return null;
  const period = item.invoicePayment;
  if (period) {
    return period.cardId && /^\d{1,4}$/.test(String(period.year)) && Number(period.year) >= 1 &&
      /^\d{1,2}$/.test(String(period.month)) && Number(period.month) < MONTHS.length
      ? period.cardId : null;
  }
  // Compatibilidade com pagamentos gerados pelo app antes dos metadados.
  const matches = (cards || []).filter(card => item.desc === `Pagamento Fatura ${card.name}`);
  return matches.length === 1 ? matches[0].id : null;
}

function history(data, year, index, visit) {
  Object.keys(data.years || {}).map(Number).filter(y => y <= year).sort((a, b) => a - b).forEach(y => {
    for (let i = 0; i <= (y === year ? index : 11); i++) visit(monthData(data, y, i), y, i);
  });
}

export function installmentYears(data) {
  const years = new Set();
  history(data, Number.MAX_SAFE_INTEGER, 11, month => {
    for (const item of month.variable || []) {
      installmentSchedule(item).forEach(part => years.add(part.year));
    }
  });
  return years;
}

export function monthlySummary(data, year, index) {
  let balance = 0, previousBalance = 0;
  const credit = new Map();
  history(data, year, index, (month, y, i) => {
    const totals = monthlyTotals(month);
    const net = cents(totals.income) - cents(totals.cashExpenses);
    balance += net;
    if (y < year || i < index) previousBalance += net;
    for (const item of month.variable || []) {
      if (!cash(item)) credit.set(item.method, (credit.get(item.method) || 0) + cents(item.val));
      const card = paymentCard(item, data.cards);
      if (card) credit.set(card, (credit.get(card) || 0) - cents(item.val));
    }
  });
  const outstanding = [...credit.values()].reduce((n, value) => n + Math.max(0, value), 0);
  const totals = monthlyTotals(monthData(data, year, index));
  const periodEnd = index < 0 ? null : dueDateInMonth(year, index, 31);
  const invoicesPending = periodEnd ? (data.cards || []).reduce((total, card) => {
    const dueDate = cardInvoiceDueDate(card, year, index);
    const cycle = dueDate && dueDate > periodEnd ? index - 1 : index;
    const cycleYear = cycle < 0 ? year - 1 : year;
    const { total: pending } = cardInvoiceBalance(data, card, cycleYear, (cycle + MONTHS.length) % MONTHS.length);
    return total + cents(pending);
  }, 0) : 0;
  return { ...totals, previousBalance: previousBalance / 100, balance: balance / 100,
    creditOutstanding: outstanding / 100,
    invoicesPending: invoicesPending / 100,
    projectedBalance: (balance - cents(totals.fixedPending) - invoicesPending) / 100 };
}

export function annualSummary(data, year, now = new Date()) {
  const cutoff = year < now.getFullYear() ? 11 : year > now.getFullYear() ? -1 : now.getMonth();
  const months = MONTHS.map((_, index) => monthlyTotals(monthData(data, year, index)));
  const included = months.slice(0, cutoff + 1);
  const summary = monthlySummary(data, year, cutoff);
  const recordedIncome = months.reduce((total, month) => total + cents(month.income), 0);
  const recordedExpenses = months.reduce((total, month) => total + cents(month.cashExpenses), 0);
  const recorded = {
    income: recordedIncome / 100,
    cashExpenses: recordedExpenses / 100,
    result: (recordedIncome - recordedExpenses) / 100,
  };
  return { ...summary, income: included.reduce((n, m) => n + cents(m.income), 0) / 100,
    cashExpenses: included.reduce((n, m) => n + cents(m.cashExpenses), 0) / 100, months, recorded };
}

function purchaseDay(item, year, index) {
  const month = `${String(year).padStart(4, '0')}-${String(index + 1).padStart(2, '0')}`;
  return typeof item.date === 'string' && item.date.slice(0, 7) === month && isCalendarDate(item.date)
    ? Number(item.date.slice(-2)) : 0;
}

function cyclePurchases(data, card, year, index) {
  const closing = cardClosingDay(card);
  const previousYear = index === 0 ? year - 1 : year;
  const previousIndex = (index + 11) % 12;
  const previous = monthData(data, previousYear, previousIndex).variable || [];
  const current = monthData(data, year, index).variable || [];
  const rows = [
    ...previous.filter(item => item.method === card.id && !installmentSchedule(item).length && purchaseDay(item, previousYear, previousIndex) > closing),
    ...current.filter(item => {
      if (item.method !== card.id || installmentSchedule(item).length) return false;
      const day = purchaseDay(item, year, index);
      return day > 0 && day <= closing;
    }),
  ];
  history(data, year, index, month => {
    for (const item of month.variable || []) {
      if (item.method !== card.id) continue;
      const parts = installmentSchedule(item);
      const part = parts.find(part => part.year === year && part.month === index);
      if (part) rows.push({ ...item, val: part.val, installment: { number: part.number, total: parts.length, schedule: parts } });
    }
  });
  return rows;
}

function paidInstallmentPeriods(data, item) {
  const parts = installmentSchedule(item);
  const paid = new Set();
  if (!parts.length) return paid;
  const periods = new Set(parts.map(part => part.year * 12 + part.month));
  history(data, Number.MAX_SAFE_INTEGER, 11, (month, year, index) => {
    for (const row of month.variable || []) {
      if (cents(row.val) <= 0 || paymentCard(row, data.cards) !== item.method) continue;
      const payment = row.invoicePayment;
      const period = payment ? Number(payment.year) * 12 + Number(payment.month) : year * 12 + index;
      if (periods.has(period)) paid.add(period);
    }
  });
  return paid;
}

export function hasInstallmentPayments(data, item) {
  return paidInstallmentPeriods(data, item).size > 0;
}

export function hasSettledInstallmentCycle(data, item, card) {
  return [...paidInstallmentPeriods(data, item)].some(period => {
    const { purchases, total } = cardInvoiceBalance(data, card, Math.floor(period / 12), period % 12);
    return purchases > 0 && total === 0;
  });
}

function cyclePayments(data, card, year, index) {
  const payments = [];
  history(data, Number.MAX_SAFE_INTEGER, 11, (month, y, i) => {
    for (const item of month.variable || []) {
      if (paymentCard(item, data.cards) !== card.id) continue;
      const period = item.invoicePayment;
      if (period ? Number(period.year) === year && Number(period.month) === index : y === year && i === index) {
        payments.push({ item, year: y, month: i });
      }
    }
  });
  return payments;
}

function invoiceTotals(purchaseRows, paymentRows) {
  const purchases = sum(purchaseRows);
  const payments = sum(paymentRows.map(row => row.item));
  return { purchases: purchases / 100, payments: payments / 100, total: Math.max(0, purchases - payments) / 100 };
}

export function cardInvoiceBalance(data, card, year, index) {
  return invoiceTotals(cyclePurchases(data, card, year, index), cyclePayments(data, card, year, index));
}

function cardDebt(data, card, year, index, undatedPurchases) {
  let debt = 0;
  history(data, year, index, (month, y, i) => {
    for (const item of month.variable || []) {
      if (item.method === card.id) {
        debt += cents(item.val);
        if (undatedPurchases && !installmentSchedule(item).length && !purchaseDay(item, y, i)) undatedPurchases.push({ item, year: y, month: i });
      }
      if (paymentCard(item, data.cards) === card.id) debt -= cents(item.val);
    }
  });
  return Math.max(0, debt);
}

export function cardInvoice(data, card, year, index) {
  const debt = cardDebt(data, card, year, index);
  return { ...cardInvoiceBalance(data, card, year, index), available: (cents(card.limit) - debt) / 100 };
}

export function cardInvoiceDetails(data, card, year, index) {
  const closing = cardClosingDay(card);
  const previousClosingDate = dueDateInMonth(year, index - 1, closing);
  const cycleStart = new Date(`${previousClosingDate}T00:00:00Z`);
  cycleStart.setUTCDate(cycleStart.getUTCDate() + 1);
  const nextMonth = (index + 1) % MONTHS.length;
  const nextYear = nextMonth === 0 ? year + 1 : year;
  const purchaseRows = cyclePurchases(data, card, year, index);
  const paymentRows = cyclePayments(data, card, year, index);
  const undatedPurchases = [];
  const debt = cardDebt(data, card, year, index, undatedPurchases);
  const unlinkedPayments = (monthData(data, year, index).variable || []).filter(item =>
    isInvoicePayment(item) && !paymentCard(item, data.cards));
  return {
    ...invoiceTotals(purchaseRows, paymentRows),
    debt: debt / 100,
    available: (cents(card.limit) - debt) / 100,
    cycleStartDate: cycleStart.toISOString().slice(0, 10),
    closingDate: dueDateInMonth(year, index, closing),
    purchaseRows,
    paymentRows,
    next: { year: nextYear, month: nextMonth, purchases: cyclePurchases(data, card, nextYear, nextMonth) },
    undatedPurchases,
    unlinkedPayments,
  };
}
