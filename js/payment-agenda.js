import { MONTHS, cardInvoiceBalance } from './finance.js';
import { cardInvoiceDueDate, dueDateInMonth } from './due-dates.js';
import { installmentSchedule } from './installments.js';

const horizonDays = 30;

export function paymentAgenda(data, now = new Date()) {
  const today = dueDateInMonth(now.getFullYear(), now.getMonth(), now.getDate());
  const end = new Date(now);
  end.setDate(end.getDate() + horizonDays);
  const through = dueDateInMonth(end.getFullYear(), end.getMonth(), end.getDate());
  const dated = [];
  const undated = [];
  const invoicePeriods = new Map();
  const cards = new Map((data.cards || []).map(card => [card.id, card]));

  function add(item) {
    if (item.dueDate) {
      if (item.dueDate <= through) dated.push({
        ...item, status: item.dueDate < today ? 'Vencido' : item.dueDate === today ? 'Vence hoje' : 'A vencer',
      });
    } else if (dueDateInMonth(item.year, item.month, 1) <= through) {
      undated.push({ ...item, status: 'Sem vencimento' });
    }
  }

  for (const [yearKey, yearData] of Object.entries(data.years || {})) {
    const year = Number(yearKey);
    if (!Number.isInteger(year) || year < 1 || year > 9999) continue;
    MONTHS.forEach((name, month) => {
      const entries = yearData.months?.[name];
      for (const row of entries?.fixed || []) {
        const value = Number(row.val);
        if (row.paid || !Number.isFinite(value) || value <= 0) continue;
        add({ type: 'fixed', id: row.id, description: row.desc, value, year, month,
          dueDate: dueDateInMonth(year, month, row.dueDay) });
      }
      for (const row of entries?.variable || []) {
        if (!cards.has(row.method)) continue;
        // Uma compra pode alimentar o ciclo do próprio mês ou do mês seguinte.
        if (!invoicePeriods.has(row.method)) invoicePeriods.set(row.method, new Set());
        const periods = invoicePeriods.get(row.method);
        const parts = installmentSchedule(row);
        if (parts.length) {
          parts.forEach(part => periods.add(part.year * 12 + part.month));
          continue;
        }
        const period = year * 12 + month;
        periods.add(period);
        periods.add(period + 1);
      }
    });
  }

  for (const [cardId, periods] of invoicePeriods) {
    const card = cards.get(cardId);
    for (const period of periods) {
      const year = Math.floor(period / 12);
      const month = period % 12;
      const dueDate = cardInvoiceDueDate(card, year, month);
      if ((dueDate ?? dueDateInMonth(year, month, 1)) > through) continue;
      const { total } = cardInvoiceBalance(data, card, year, month);
      if (total > 0) add({ type: 'invoice', id: cardId, description: card.name, value: total, year, month, dueDate });
    }
  }
  dated.sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  undated.sort((a, b) => a.year - b.year || a.month - b.month);
  return { today, through, dated, undated };
}
