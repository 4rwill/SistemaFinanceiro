import { cardInvoiceDetails } from './finance.js';
import { db, MONTHS, selectedYear } from './model.js';
import { cardInvoiceDueDate, formatDueDate } from './due-dates.js';
import { formatBRL } from './privacy.js';
import { paginate } from './pagination.js';
import { escapeHTML } from './view.js';

let selectedCardId = null;
let purchasePeriod;
const purchaseStates = new Map();
const periodLabel = (year, month) => `${MONTHS[month].replace('marco', 'março')} de ${year}`;

export function resetInvoiceDetails() {
  selectedCardId = null;
  purchasePeriod = undefined;
  purchaseStates.clear();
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
  return [...items].sort((a, b) => a.date.localeCompare(b.date)).map(item => ({ item, date: formatDueDate(item.date) }));
}

const purchaseCategory = item => String(item.cat ?? '').trim() || 'Sem categoria';
const normalizedSearch = value => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLocaleLowerCase('pt-BR');
const countLabel = count => `${count} ${count === 1 ? 'compra' : 'compras'}`;

function purchaseSection({ key, title, rows, empty, note }) {
  const state = purchaseStates.get(key) || { open: key === 'current', query: '', category: '', page: 1 };
  purchaseStates.set(key, state);
  const categories = [...new Set(rows.map(({ item }) => purchaseCategory(item)))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  return `<details id="invoice-purchases-${key}" class="invoice-section invoice-purchases" ${state.open ? 'open' : ''}>
    <summary>
      <strong id="invoice-purchase-title-${key}">${title}</strong>
      <span>${countLabel(rows.length)}</span>
      <i class="fas fa-chevron-down" aria-hidden="true"></i>
    </summary>
    <div class="invoice-purchase-content">
      ${note ? `<p>${note}</p>` : ''}
      ${rows.length ? `<div class="invoice-filters">
        <label>Buscar compras<input type="search" placeholder="Descrição ou categoria" /></label>
        <label>Categoria<select><option value="">Todas as categorias</option>${categories.map(category =>
          `<option value="${escapeHTML(category)}">${escapeHTML(category)}</option>`).join('')}</select></label>
      </div>
      <div class="invoice-filter-status" hidden>
        <p role="status" data-purchase-count></p>
        <button type="button" class="btn-cancel" data-reset-filters hidden>Limpar filtros</button>
      </div>
      <div data-purchase-results tabindex="-1"></div>
      <nav class="invoice-purchase-pagination" aria-labelledby="invoice-purchase-title-${key}" hidden>
        <button type="button" class="btn-cancel" data-purchase-prev>Anterior</button>
        <span data-purchase-page></span>
        <button type="button" class="btn-cancel" data-purchase-next>Próxima</button>
      </nav>` : `<p>${empty}</p>`}
    </div>
  </details>`;
}

function bindPurchaseSection({ key, rows }) {
  const section = document.getElementById(`invoice-purchases-${key}`);
  const state = purchaseStates.get(key);
  section.ontoggle = () => { state.open = section.open; };
  if (!rows.length) return;

  const query = section.querySelector('input');
  const category = section.querySelector('select');
  const clear = section.querySelector('[data-reset-filters]');
  const count = section.querySelector('[data-purchase-count]');
  const filterStatus = count.parentElement;
  const results = section.querySelector('[data-purchase-results]');
  const pagination = section.querySelector('nav');
  const previous = section.querySelector('[data-purchase-prev]');
  const next = section.querySelector('[data-purchase-next]');
  const pageLabel = section.querySelector('[data-purchase-page]');
  query.value = state.query;
  category.value = state.category;
  if (!category.value) category.value = state.category = '';

  function renderResults() {
    const term = normalizedSearch(state.query);
    const matches = rows.filter(({ item }) => {
      const label = purchaseCategory(item);
      return (!state.category || label === state.category) &&
        (!term || normalizedSearch(`${purchaseDescription(item)} ${label}`).includes(term));
    });
    const { items, page, pages, total, start, end } = paginate(matches, state.page);
    state.page = page;
    count.textContent = pages > 1 ? `${start}–${end} de ${countLabel(total)}` : countLabel(total);
    results.innerHTML = total ? `<ul class="invoice-entries" role="list">${items.map(({ item, date }) =>
      invoiceRow(purchaseDescription(item), purchaseCategory(item), date, item.val)).join('')}</ul>` : '<p>Nenhuma compra encontrada para estes filtros.</p>';
    const hasFilters = Boolean(state.query || state.category);
    clear.hidden = !hasFilters;
    filterStatus.hidden = !hasFilters && pages === 1;
    pagination.hidden = pages === 1;
    previous.disabled = page === 1;
    next.disabled = page === pages;
    pageLabel.textContent = `Página ${page} de ${pages}`;
  }

  function filter() {
    Object.assign(state, { query: query.value, category: category.value, page: 1 });
    renderResults();
  }
  query.oninput = filter;
  category.onchange = filter;
  clear.onclick = () => {
    query.value = category.value = '';
    filter();
    query.focus();
  };
  previous.onclick = () => { state.page--; renderResults(); results.focus(); };
  next.onclick = () => { state.page++; renderResults(); results.focus(); };
  renderResults();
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
  const period = `${year}:${month}`;
  if (period !== purchasePeriod) purchaseStates.clear();
  purchasePeriod = period;
  const details = cardInvoiceDetails(db, card, year, month);
  const due = cardInvoiceDueDate(card, year, month);
  const title = document.getElementById('invoice-title');
  title.textContent = card.name;
  const cardHeading = document.getElementById('invoice-card-heading');
  cardHeading.style.setProperty('--invoice-card-color', CSS.supports('color', card.color) ? card.color : 'var(--primary)');
  document.getElementById('invoice-back').onclick = closeInvoiceDetails;
  document.getElementById('invoice-period-label').textContent = `Fatura de ${periodLabel(year, month)}`;
  document.getElementById('invoice-cycle').textContent =
    `${formatDueDate(details.cycleStartDate)} a ${formatDueDate(details.closingDate)}`;
  const dueField = document.getElementById('invoice-due');
  dueField.hidden = !due;
  const dueTime = dueField.querySelector('time');
  dueTime.dateTime = due || '';
  dueTime.textContent = formatDueDate(due);

  const payments = details.paymentRows.map(({ item, year, month }) =>
    paymentRow(item, year, month, item.invoicePayment ? 'Vinculado a esta fatura' : 'Registro legado identificado'));
  const currentPurchases = { key: 'current', title: 'Compras desta fatura', rows: purchaseRows(details.purchaseRows), empty: 'Nenhuma compra neste ciclo.' };
  const nextPurchases = { key: 'next', title: `Compras na próxima fatura · ${periodLabel(details.next.year, details.next.month)}`,
    rows: purchaseRows(details.next.purchases), empty: 'Nenhuma compra lançada para o próximo ciclo.',
    note: 'Compras após o fechamento entram neste ciclo.' };
  const undatedPurchases = { key: 'undated', title: 'Compras sem ciclo', rows: details.undatedPurchases.map(({ item, year, month }) =>
    ({ item, date: `Registro em ${periodLabel(year, month)}` })),
    note: 'Estas compras têm data ausente ou incompatível com o mês registrado. Elas entram na dívida acumulada do cartão, fora do saldo da fatura.' };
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
    ${purchaseSection(currentPurchases)}
    ${invoiceSection('Pagamentos desta fatura', payments, payments.length ? '' : 'Nenhum pagamento associado a este ciclo.')}
    ${purchaseSection(nextPurchases)}
    ${undatedPurchases.rows.length ? purchaseSection(undatedPurchases) : ''}
    ${details.unlinkedPayments.length ? invoiceSection('Pagamentos sem associação', details.unlinkedPayments.map(item =>
      paymentRow(item, year, month, 'Cartão não identificado')),
      'Há registros deste mês sem vínculo confiável. Eles permanecem como saídas de caixa. Confira os lançamentos antes de quitar a fatura.') : ''}`;

  bindPurchaseSection(currentPurchases);
  bindPurchaseSection(nextPurchases);
  if (undatedPurchases.rows.length) bindPurchaseSection(undatedPurchases);
  const pay = document.getElementById('invoice-pay');
  if (pay) pay.onclick = () => window.payInvoiceForPeriod(card.id, year, month);
  if (payHadFocus) (pay || title).focus({ preventScroll: true });
  return true;
}
