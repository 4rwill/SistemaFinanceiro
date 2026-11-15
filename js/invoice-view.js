import { cardInvoiceDetails } from './finance.js';
import { db, MONTHS, selectedYear } from './model.js';
import { cardInvoiceDueDate, formatDueDate } from './due-dates.js';
import { formatBRL } from './privacy.js';
import { escapeHTML } from './view.js';

let selectedCardId = null;
const periodLabel = (year, month) => `${MONTHS[month].replace('marco', 'março')} de ${year}`;

export function resetInvoiceDetails() {
  selectedCardId = null;
}

export function openInvoiceDetails(cardId) {
  selectedCardId = cardId;
  window.refreshActiveViews();
  document.getElementById('invoice-title')?.focus();
}

function closeInvoiceDetails() {
  const cardId = selectedCardId;
  resetInvoiceDetails();
  window.refreshActiveViews();
  const trigger = [...document.querySelectorAll('[data-invoice-card]')]
    .find(button => button.dataset.invoiceCard === String(cardId));
  (trigger || document.getElementById('page-title'))?.focus();
}

function purchaseDescription(item) {
  const number = Number(item.installment?.number);
  const total = Number(item.installment?.total);
  const description = item.desc || 'Compra';
  if (Number.isInteger(number) && Number.isInteger(total) && total > 1 && number >= 1 && number <= total) {
    return `${description} · parcela ${number} de ${total}`;
  }
  return description;
}

function invoiceRow(description, secondary, date, value) {
  return `<li class="invoice-entry">
    <span class="invoice-entry-date">${escapeHTML(date)}</span>
    <span class="invoice-entry-details"><strong>${escapeHTML(description)}</strong><small>${escapeHTML(secondary)}</small></span>
    <strong class="invoice-entry-value">${formatBRL(value)}</strong>
  </li>`;
}

function purchaseRows(items) {
  return [...items].sort((a, b) => a.date.localeCompare(b.date)).map(item =>
    invoiceRow(purchaseDescription(item), item.cat || 'Sem categoria', formatDueDate(item.date), item.val));
}

function paymentRow(item, year, month, type) {
  const date = formatDueDate(item.date) || `Sem data · ${periodLabel(year, month)}`;
  return invoiceRow(item.desc || 'Pagamento da fatura', type, date, item.val);
}

function invoiceSection(title, rows, note) {
  return `<section class="invoice-section">
    <h3>${title}</h3>
    ${note ? `<p>${note}</p>` : ''}
    ${rows.length ? `<ul class="invoice-entries" role="list">${rows.join('')}</ul>` : ''}
  </section>`;
}

export function renderInvoiceDetails() {
  const panel = document.getElementById('invoice-details');
  if (!panel) return false;
  const card = db.cards?.find(item => item.id === selectedCardId);
  const content = document.getElementById('invoice-content');
  panel.hidden = !card;
  document.getElementById('cards-overview').hidden = Boolean(card);
  if (!card) {
    resetInvoiceDetails();
    content.innerHTML = '';
    return false;
  }

  const year = selectedYear;
  const month = MONTHS.indexOf(document.getElementById('month-select').value);
  const details = cardInvoiceDetails(db, card, year, month);
  const due = formatDueDate(cardInvoiceDueDate(card, year, month));
  const title = document.getElementById('invoice-title');
  title.textContent = `Fatura · ${card.name}`;
  document.getElementById('invoice-back').onclick = closeInvoiceDetails;
  document.getElementById('invoice-period-label').textContent = periodLabel(year, month);
  document.getElementById('invoice-cycle').textContent =
    `Compras após ${formatDueDate(details.previousClosingDate)} e até ${formatDueDate(details.closingDate)}, inclusive. ` +
    `Compras após o fechamento entram na próxima fatura.${due ? ` Vencimento em ${due}.` : ''}`;

  const payments = details.paymentRows.map(({ item, year, month }) =>
    paymentRow(item, year, month, item.invoicePayment ? 'Vinculado a esta fatura' : 'Registro legado identificado'));
  const status = details.total > 0 ? 'Em aberto' : details.purchaseRows.length && details.payments > 0 ? 'Quitada' : 'Sem saldo a pagar';
  const payHadFocus = document.activeElement?.id === 'invoice-pay';
  content.innerHTML = `
    <div class="invoice-section invoice-summary">
      <dl>
        <div><dt>Total de compras</dt><dd>${formatBRL(details.purchases)}</dd></div>
        <div><dt>Pagamentos registrados</dt><dd>${formatBRL(details.payments)}</dd></div>
        <div class="invoice-remaining"><dt>Saldo da fatura</dt><dd>${formatBRL(details.total)}</dd></div>
      </dl>
      <div class="invoice-actions">
        <p role="status">${status}</p>
        ${details.total > 0 ? '<button type="button" id="invoice-pay" class="btn-save">Pagar fatura</button>' : ''}
      </div>
    </div>
    <div class="invoice-section invoice-card-balance">
      <h3>Posição do cartão</h3>
      <dl>
        <div><dt>Dívida total do cartão</dt><dd>${formatBRL(details.debt)}</dd></div>
        <div><dt>Limite disponível</dt><dd>${formatBRL(details.available)}</dd></div>
      </dl>
      <p>Posição até o fim de ${periodLabel(year, month)}. Inclui compras já lançadas para ciclos seguintes.</p>
    </div>
    ${invoiceSection('Compras desta fatura', purchaseRows(details.purchaseRows), details.purchaseRows.length ? '' : 'Nenhuma compra neste ciclo.')}
    ${invoiceSection('Pagamentos desta fatura', payments, payments.length ? '' : 'Nenhum pagamento associado a este ciclo.')}
    ${invoiceSection(`Compras na próxima fatura · ${periodLabel(details.next.year, details.next.month)}`,
      purchaseRows(details.next.purchases), details.next.purchases.length ? '' : 'Nenhuma compra lançada para o próximo ciclo.')}
    ${details.undatedPurchases.length ? invoiceSection('Compras sem ciclo', details.undatedPurchases.map(({ item, year, month }) =>
      invoiceRow(purchaseDescription(item), item.cat || 'Sem categoria', `Registro em ${periodLabel(year, month)}`, item.val)),
      'Estas compras têm data ausente ou incompatível com o mês registrado. Elas entram na dívida acumulada do cartão, fora do saldo da fatura.') : ''}
    ${details.unlinkedPayments.length ? invoiceSection('Pagamentos sem associação', details.unlinkedPayments.map(item =>
      paymentRow(item, year, month, 'Cartão não identificado')),
      'Há registros deste mês sem vínculo confiável. Eles permanecem como saídas de caixa. Confira os lançamentos antes de quitar a fatura.') : ''}`;

  const pay = document.getElementById('invoice-pay');
  if (pay) pay.onclick = () => window.payInvoiceForPeriod(card.id, year, month);
  if (payHadFocus) (pay || title).focus({ preventScroll: true });
  return true;
}
