// Cálculos puros. Valores são somados em centavos e retornados em reais.
export const MONTHS = ['janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const cents = value => Number.isFinite(Number(value)) ? Math.round(Number(value) * 100) : 0;
const sum = rows => (rows || []).reduce((total, row) => total + cents(row.val), 0);
const cash = item => !item.method || item.method === 'debit';
const monthData = (data, year, index) => data.years?.[year]?.months?.[MONTHS[index]] || {};

export function monthlyTotals(month = {}) {
  const fixed = month.fixed || [], variable = month.variable || [];
  return {
    income: sum(month.income) / 100,
    cashExpenses: (sum(fixed.filter(item => item.paid)) + sum(variable.filter(cash))) / 100,
    fixedPending: sum(fixed.filter(item => !item.paid)) / 100,
    creditPurchases: sum(variable.filter(item => !cash(item))) / 100,
  };
}

function paymentCard(item, cards) {
  if (!cash(item)) return null;
  if (item.invoicePayment) return item.invoicePayment.cardId;
  // Compatibilidade com pagamentos gerados pelo app antes dos metadados.
  const category = String(item.cat || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  if (category !== 'cartao de credito') return null;
  const matches = (cards || []).filter(card => item.desc === `Pagamento Fatura ${card.name}`);
  return matches.length === 1 ? matches[0].id : null;
}

function history(data, year, index, visit) {
  Object.keys(data.years || {}).map(Number).filter(y => y <= year).sort((a, b) => a - b).forEach(y => {
    for (let i = 0; i <= (y === year ? index : 11); i++) visit(monthData(data, y, i), y, i);
  });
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
  return { ...totals, previousBalance: previousBalance / 100, balance: balance / 100,
    creditOutstanding: outstanding / 100,
    projectedBalance: (balance - cents(totals.fixedPending) - outstanding) / 100 };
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

export function cardInvoiceBalance(data, card, year, index) {
  const closing = Math.min(31, Math.max(1, Number(card.closing) || 31));
  const previousYear = index === 0 ? year - 1 : year;
  const previousIndex = (index + 11) % 12;
  const previous = monthData(data, previousYear, previousIndex).variable || [];
  const current = monthData(data, year, index).variable || [];
  const day = item => Number(String(item.date || '').split('-')[2]);
  const purchases = sum(previous.filter(item => item.method === card.id && day(item) > closing))
    + sum(current.filter(item => item.method === card.id && day(item) > 0 && day(item) <= closing));
  let payments = 0;
  history(data, Number.MAX_SAFE_INTEGER, 11, (month, y, i) => {
    for (const item of month.variable || []) {
      if (paymentCard(item, data.cards) !== card.id) continue;
      const period = item.invoicePayment;
      if (period ? Number(period.year) === year && Number(period.month) === index : y === year && i === index) payments += cents(item.val);
    }
  });
  return { purchases: purchases / 100, payments: payments / 100,
    total: Math.max(0, purchases - payments) / 100 };
}

export function cardInvoice(data, card, year, index) {
  let debt = 0;
  history(data, year, index, month => {
    for (const item of month.variable || []) {
      if (item.method === card.id) debt += cents(item.val);
      if (paymentCard(item, data.cards) === card.id) debt -= cents(item.val);
    }
  });
  return { ...cardInvoiceBalance(data, card, year, index), available: (cents(card.limit) - Math.max(0, debt)) / 100 };
}
