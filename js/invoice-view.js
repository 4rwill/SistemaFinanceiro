import { cardInvoiceDetails, isExternalInvoicePayment } from './finance.js';
import { db, MONTHS, selectedYear } from './model.js';
import { cardInvoiceDueDate, formatDueDate } from './due-dates.js';
import { formatBRL } from './privacy.js';
import { paginate } from './pagination.js';
import { escapeHTML } from './view.js';

let selectedCardId = null;
let activeTab = 'current';
let cardPositionOpen = false;
let purchasePeriod;
const purchaseStates = new Map();
const periodLabel = (year, month) => `${MONTHS[month].replace('marco', 'março')} de ${year}`;

export function resetInvoiceDetails() {
  selectedCardId = null;
  activeTab = 'current';
  cardPositionOpen = false;
  purchasePeriod = undefined;
  purchaseStates.clear();
}

export function selectInvoiceCard(cardId) {
  selectedCardId = cardId;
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

function installmentDetails(item) {
  const parts = item.installment?.schedule || [];
  if (!parts.length) return '';
  return `<details class="invoice-installments"><summary>Ver parcelas</summary><ol class="installment-rows">${parts.map(part =>
    `<li${part.number === item.installment?.number ? ' aria-current="true"' : ''}>
      <span>${part.number} de ${parts.length} · ${periodLabel(part.year, part.month)}</span><strong>${formatBRL(part.val)}</strong></li>`).join('')}</ol></details>`;
}

function invoiceRow(description, secondary, date, value, extra = '') {
  return `<li class="invoice-entry">
    <span class="invoice-entry-date">${escapeHTML(date)}</span>
    <div class="invoice-entry-details"><strong>${escapeHTML(description)}</strong><small>${escapeHTML(secondary)}</small></div>
    <strong class="invoice-entry-value">${formatBRL(value)}</strong>
    ${extra}
  </li>`;
}

function purchaseRows(items) {
  return [...items].sort((a, b) => a.date.localeCompare(b.date)).map(item => ({ item, date: formatDueDate(item.date) }));
}

const purchaseCategory = item => String(item.cat ?? '').trim() || 'Sem categoria';
const normalizedSearch = value => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLocaleLowerCase('pt-BR');
const countLabel = count => `${count} ${count === 1 ? 'compra' : 'compras'}`;

function purchaseSection({ key, title, rows, empty, note }) {
  const state = purchaseStates.get(key) || { open: key !== 'undated', searchOpen: false, query: '', category: '', page: 1 };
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
        <label>Categoria<select><option value="">Todas as categorias</option>${categories.map(category =>
          `<option value="${escapeHTML(category)}">${escapeHTML(category)}</option>`).join('')}</select></label>
        <button type="button" class="btn-icon invoice-search-toggle" aria-label="Buscar compras" aria-expanded="${state.searchOpen}" aria-controls="invoice-search-${key}">
          <i class="fas fa-search" aria-hidden="true"></i>
        </button>
        <label id="invoice-search-${key}" class="invoice-search-field" ${state.searchOpen ? '' : 'hidden'}>Buscar compras<input type="search" placeholder="Descrição ou categoria" /></label>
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
  const searchToggle = section.querySelector('.invoice-search-toggle');
  const searchField = query.parentElement;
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
      invoiceRow(purchaseDescription(item), purchaseCategory(item), date, item.val, installmentDetails(item))).join('')}</ul>` : '<p>Nenhuma compra encontrada para estes filtros.</p>';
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
  let searchAnimation;
  searchToggle.onclick = () => {
    const height = searchField.getBoundingClientRect().height;
    const opacity = searchField.hidden ? 0 : Number(getComputedStyle(searchField).opacity);
    const marginTop = searchField.hidden ? '-10px' : getComputedStyle(searchField).marginTop;
    searchAnimation?.cancel();
    state.searchOpen = !state.searchOpen;
    searchToggle.setAttribute('aria-expanded', String(state.searchOpen));
    searchField.inert = !state.searchOpen;
    searchField.hidden = false;
    if (state.searchOpen) query.focus({ preventScroll: true });
    else {
      if (searchField.contains(document.activeElement)) searchToggle.focus({ preventScroll: true });
      query.value = '';
      filter();
    }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      searchField.hidden = !state.searchOpen;
      return;
    }
    const animation = searchField.animate([
      { height: `${height}px`, opacity, marginTop, overflow: 'hidden' },
      { height: state.searchOpen ? `${searchField.getBoundingClientRect().height}px` : '0px',
        opacity: state.searchOpen ? 1 : 0, marginTop: state.searchOpen ? '0px' : '-10px', overflow: 'hidden' },
    ], { duration: 220, easing: 'cubic-bezier(0.2, 0, 0, 1)' });
    searchAnimation = animation;
    animation.onfinish = () => {
      if (searchAnimation !== animation) return;
      searchField.hidden = !state.searchOpen;
      searchAnimation = null;
    };
  };
  query.onkeydown = event => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    searchToggle.click();
    searchToggle.focus();
  };
  category.onchange = filter;
  clear.onclick = () => {
    query.value = category.value = '';
    filter();
    (state.searchOpen ? query : searchToggle).focus();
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
  if (!panel) return;
  const cards = db.cards || [];
  const card = cards.find(item => item.id === selectedCardId) || cards[0];
  const content = document.getElementById('invoice-content');
  const totals = document.getElementById('invoice-totals');
  const picker = document.getElementById('invoice-card-picker');
  const cardSelect = document.getElementById('invoice-card-select');
  panel.hidden = !card;
  document.getElementById('invoice-empty').hidden = Boolean(card);
  picker.hidden = cards.length < 2;
  if (!card) {
    resetInvoiceDetails();
    content.replaceChildren();
    totals.replaceChildren();
    cardSelect.replaceChildren();
    return;
  }
  selectInvoiceCard(card.id);
  cardSelect.replaceChildren(...cards.map(item => new Option(item.name, String(item.id), false, item === card)));
  cardSelect.onchange = () => {
    const selection = cards[cardSelect.selectedIndex];
    if (!selection) return;
    selectInvoiceCard(selection.id);
    renderInvoiceDetails();
  };

  const year = selectedYear;
  const month = MONTHS.indexOf(document.getElementById('month-select').value);
  const period = JSON.stringify([card.id, year, month]);
  if (period !== purchasePeriod) purchaseStates.clear();
  purchasePeriod = period;
  const details = cardInvoiceDetails(db, card, year, month);
  const due = cardInvoiceDueDate(card, year, month);
  const title = document.getElementById('invoice-title');
  title.textContent = `Fatura de ${periodLabel(year, month)}`;
  const cardName = document.getElementById('invoice-card-name');
  cardName.textContent = card.name;
  cardName.hidden = !picker.hidden;
  const cardHeading = document.getElementById('invoice-card-heading');
  const color = CSS.supports('color', card.color) ? card.color : 'var(--primary)';
  cardHeading.style.setProperty('--invoice-card-color', color);
  picker.style.setProperty('--invoice-card-color', color);
  document.getElementById('invoice-edit-card').onclick = () => window.openCardModal(card.id);
  document.getElementById('invoice-delete-card').onclick = async () => {
    await window.deleteCard(card.id);
    if (!db.cards.some(item => item.id === card.id)) {
      (picker.hidden ? document.getElementById('invoice-add-card') : cardSelect).focus();
    }
  };

  const payments = details.paymentRows.map(({ item, year, month }) => {
    let source = 'Registro legado identificado';
    if (item.invoicePayment) source = isExternalInvoicePayment(item) ? 'Pago por fora do app' : 'Abatido do saldo do app';
    return paymentRow(item, year, month, source);
  });
  const currentPurchases = { key: 'current', title: 'Compras desta fatura', rows: purchaseRows(details.purchaseRows), empty: 'Nenhuma compra neste ciclo.' };
  const nextPurchases = { key: 'next', title: `Compras na próxima fatura · ${periodLabel(details.next.year, details.next.month)}`,
    rows: purchaseRows(details.next.purchases), empty: 'Nenhuma compra lançada para o próximo ciclo.',
    note: 'Compras após o fechamento entram neste ciclo.' };
  const undatedPurchases = { key: 'undated', title: 'Compras sem ciclo', rows: details.undatedPurchases.map(({ item, year, month }) =>
    ({ item, date: `Registro em ${periodLabel(year, month)}` })),
    note: 'Estas compras têm data ausente ou incompatível com o mês registrado. Elas entram na dívida acumulada do cartão, fora do saldo da fatura.' };
  const status = details.total > 0 ? 'Em aberto' : details.purchaseRows.length && details.payments > 0 ? 'Quitada' : 'Sem saldo a pagar';
  const payHadFocus = document.activeElement?.id === 'invoice-pay';
  totals.innerHTML = `
    <div class="invoice-actions">
      <div class="invoice-remaining">
        <span>Saldo a pagar</span>
        <strong>${formatBRL(details.total)}</strong>
        <small role="status">${details.total > 0 && due ? `Vence em <time datetime="${due}">${formatDueDate(due)}</time>` : status}</small>
      </div>
      ${details.total > 0 ? '<button type="button" id="invoice-pay" class="btn-save"><i class="fas fa-wallet" aria-hidden="true"></i> Pagar fatura</button>' : ''}
    </div>
    <dl class="invoice-summary-totals">
      <div><dt>Total de compras</dt><dd>${formatBRL(details.purchases)}</dd></div>
      <div><dt>Já pago</dt><dd>${formatBRL(details.payments)}</dd></div>
    </dl>`;

  content.innerHTML = `
    <div id="invoice-panel-current" role="tabpanel" tabindex="0" aria-labelledby="invoice-tab-current">
      ${purchaseSection(currentPurchases)}
      ${undatedPurchases.rows.length ? purchaseSection(undatedPurchases) : ''}
    </div>
    <div id="invoice-panel-payments" role="tabpanel" tabindex="0" aria-labelledby="invoice-tab-payments">
      ${invoiceSection('Pagamentos desta fatura', payments, payments.length ? '' : 'Nenhum pagamento associado a este ciclo.')}
      ${details.unlinkedPayments.length ? invoiceSection('Pagamentos sem associação', details.unlinkedPayments.map(item =>
        paymentRow(item, year, month, isExternalInvoicePayment(item) ? 'Pago por fora do app' : 'Saída de caixa')),
        'Há registros deste mês sem vínculo confiável. Confira os lançamentos antes de quitar a fatura.') : ''}
    </div>
    <div id="invoice-panel-next" role="tabpanel" tabindex="0" aria-labelledby="invoice-tab-next">${purchaseSection(nextPurchases)}</div>
    <details class="invoice-section invoice-card-balance" ${cardPositionOpen ? 'open' : ''}>
      <summary>Limite e ciclo do cartão</summary>
      <dl>
        <div><dt>Dívida total do cartão</dt><dd>${formatBRL(details.debt)}</dd></div>
        <div><dt>Limite disponível</dt><dd>${formatBRL(details.available)}</dd></div>
        <div><dt>Ciclo de compras</dt><dd>${formatDueDate(details.cycleStartDate)} a ${formatDueDate(details.closingDate)}</dd></div>
        ${due ? `<div><dt>Vencimento</dt><dd><time datetime="${due}">${formatDueDate(due)}</time></dd></div>` : ''}
      </dl>
      <p>Posição até o fim de ${periodLabel(year, month)}. Inclui compras já lançadas para ciclos seguintes.</p>
    </details>`;

  bindPurchaseSection(currentPurchases);
  bindPurchaseSection(nextPurchases);
  if (undatedPurchases.rows.length) bindPurchaseSection(undatedPurchases);
  const position = content.querySelector('.invoice-card-balance');
  position.ontoggle = () => { cardPositionOpen = position.open; };
  const tabs = [...panel.querySelectorAll('[data-invoice-tab]')];
  function selectTab(tab) {
    activeTab = tab;
    tabs.forEach(button => {
      const selected = button.dataset.invoiceTab === activeTab;
      button.setAttribute('aria-selected', String(selected));
      button.tabIndex = selected ? 0 : -1;
      document.getElementById(button.getAttribute('aria-controls')).hidden = !selected;
    });
  }
  tabs.forEach((button, index) => {
    button.onclick = () => selectTab(button.dataset.invoiceTab);
    button.onkeydown = event => {
      const next = { ArrowLeft: (index + tabs.length - 1) % tabs.length, ArrowRight: (index + 1) % tabs.length,
        Home: 0, End: tabs.length - 1 }[event.key];
      if (next === undefined) return;
      event.preventDefault();
      tabs[next].click();
      tabs[next].focus();
    };
  });
  selectTab(activeTab);
  const pay = document.getElementById('invoice-pay');
  if (pay) pay.onclick = () => window.payInvoiceForPeriod(card.id, year, month);
  if (payHadFocus) (pay || title).focus({ preventScroll: true });
}
