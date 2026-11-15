import { annualSummary, monthlySummary, cardInvoice } from './finance.js';
import { cardInvoiceDueDate, dueDateInMonth, formatDueDate } from './due-dates.js';
import { paymentAgenda } from './payment-agenda.js';
import { db, MONTHS, getMonths, selectedYear, setSelectedYear } from './model.js';
import { paginate, PAGE_SIZE } from './pagination.js';
import { renderOnboarding } from './onboarding.js';
import { formatBRL, formatPercent, isPrivacyMode, togglePrivacyPreference } from './privacy.js';
import { openInvoiceDetails, renderInvoiceDetails, resetInvoiceDetails } from './invoice-view.js';

export { formatBRL, formatPercent, isPrivacyMode } from './privacy.js';

const transactionPages = new Map();
function transactionPage(items, month, type, viewState, tbody) {
  const empty = document.getElementById(`empty-${type}`);
  if (empty) {
    const filter = type === 'fixed' ? viewState.filterFixed : type === 'variable' ? viewState.filter : 'all';
    const filtered = getMonths()[month][type].length > 0 && Boolean(filter && filter !== 'all');
    empty.hidden = items.length > 0;
    empty.querySelector('[data-empty]').hidden = filtered;
    empty.querySelector('[data-filtered]').hidden = !filtered;
    tbody.closest('.table-container').hidden = !items.length;
  }
  const key=JSON.stringify([selectedYear,month,type,viewState.filter||'all',viewState.filterFixed||'all',viewState.sortCol,viewState.sortAsc]);
  let state=transactionPages.get(type);
  if(!state||state.key!==key)state={key,page:1};
  const result=paginate(items,state.page);
  transactionPages.set(type,state);
  let controls=document.getElementById(`pagination-${type}`);
  if(!controls){controls=document.createElement('nav');controls.id=`pagination-${type}`;controls.className='transaction-pagination';tbody.closest('.table-container').after(controls);}
  const sectionName={fixed:'despesas fixas',variable:'gastos variáveis',income:'entradas'}[type];
  controls.setAttribute('aria-label',`Paginação de ${sectionName}`);
  controls.innerHTML=`<span class="pagination-count" aria-live="polite"><strong>${result.start}–${result.end}</strong> de ${result.total} registros</span><div class="pagination-navigation"><button type="button" data-page-direction="-1" ${result.page===1?'disabled':''} aria-label="Página anterior de ${sectionName}"><i class="fas fa-chevron-left" aria-hidden="true"></i><span>Anterior</span></button><span class="pagination-current">Página <strong>${result.page}</strong> de ${result.pages}</span><button type="button" data-page-direction="1" ${result.page===result.pages?'disabled':''} aria-label="Próxima página de ${sectionName}"><span>Próxima</span><i class="fas fa-chevron-right" aria-hidden="true"></i></button></div>`;
  controls.hidden=result.total===0;
  controls.querySelectorAll('button').forEach(button=>button.onclick=()=>{
    state.page=result.page+Number(button.dataset.pageDirection);renderTableRows(month,type,viewState);
    const nextControls=document.getElementById(`pagination-${type}`);
    const nextButton = nextControls.querySelector(`button[data-page-direction="${button.dataset.pageDirection}"]:not(:disabled)`)
      || nextControls.querySelector('button:not(:disabled)');
    nextButton?.focus({preventScroll:true});
  });
  return result.items;
}

// Categorias padrão (UI - chips)
const DEFAULT_CATEGORIES = [
  { name: 'ALIMENTAÇÃO', icon: 'fa-utensils' },
  { name: 'MORADIA', icon: 'fa-home' },
  { name: 'TRANSPORTE', icon: 'fa-car' },
  { name: 'LAZER', icon: 'fa-gamepad' },
  { name: 'SAÚDE', icon: 'fa-heartbeat' },
  { name: 'EDUCAÇÃO', icon: 'fa-graduation-cap' },
  { name: 'COMPRAS', icon: 'fa-shopping-bag' },
  { name: 'SERVIÇOS', icon: 'fa-tools' },
  { name: 'VIAGEM', icon: 'fa-plane' },
];

// Mantém instâncias de gráficos por seção dentro da View
const sectionCharts = { fixed: null, variable: null };

function destroySectionChart(type) {
  sectionCharts[type]?.destroy();
  sectionCharts[type] = null;
}

export function clearFinancialViews() {
  resetInvoiceDetails();
  for (const name of ['mainChartInst', 'catChartInst']) {
    window[name]?.destroy();
    window[name] = null;
  }
  destroySectionChart('fixed');
  destroySectionChart('variable');
  transactionPages.clear();
  for (const view of ['dashboard', 'monthly', 'cards', 'goals']) {
    const container = document.getElementById(`view-${view}`);
    if (container) container.innerHTML = '';
  }
  const toast = document.getElementById('toast');
  if (toast) {
    clearTimeout(toastTimer);
    toast.classList.remove('show');
    toast.textContent = '';
  }
}

// Cache simples de templates já carregados
const loadedTemplates = new Set();
const pendingTemplates = new Map();

export function loadTemplate(containerId, templatePath) {
  if (pendingTemplates.has(containerId)) return pendingTemplates.get(containerId);
  const request = fetchTemplate(containerId, templatePath)
    .finally(() => pendingTemplates.delete(containerId));
  pendingTemplates.set(containerId, request);
  return request;
}

async function fetchTemplate(containerId, templatePath) {
  const container = document.getElementById(containerId);
  if (!container) throw new Error(`Container não encontrado: ${containerId}`);

  const res = await fetch(templatePath, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`Falha ao carregar template: ${templatePath}`);

  const html = await res.text();
  if (!html.trim()) throw new Error(`Template vazio: ${templatePath}`);
  container.innerHTML = html;
  loadedTemplates.add(containerId);
}

export function isTemplateLoaded(containerId) {
  return loadedTemplates.has(containerId) && document.getElementById(containerId)?.innerHTML?.trim();
}

export async function ensureViewTemplateLoaded(viewId) {
  const containerId = `view-${viewId}`;
  if (isTemplateLoaded(containerId)) return;

  const map = {
    dashboard: 'templates/dashboard.html',
    monthly: 'templates/monthly.html',
    cards: 'templates/cards.html',
    goals: 'templates/goals.html',
  };

  const templatePath = map[viewId];
  if (!templatePath) throw new Error(`Template desconhecido para viewId=${viewId}`);
  await loadTemplate(containerId, templatePath);
}

export async function ensureModalsLoaded() {
  if (isTemplateLoaded('modal-root')) return;
  await loadTemplate('modal-root', 'templates/modals.html');
}

export function escapeHTML(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

let toastTimer;
export function showToast({ storage = 'cloud' } = {}) {
  const t = document.getElementById('toast');
  if (t) {
    t.innerHTML = storage === 'memory'
      ? '<i class="fas fa-desktop"></i> Alterado na demonstração; não salvo na nuvem'
      : '<i class="fas fa-cloud-upload-alt"></i> Salvo na Nuvem';
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      t.classList.remove('show');
      t.textContent = '';
    }, 5000);
  }
}

// --- MODO PRIVACIDADE ---
export function updatePrivacyControl() {
  const button = document.getElementById('btn-privacy-toggle');
  button?.setAttribute('aria-pressed', String(isPrivacyMode));
  const icon = document.getElementById('privacy-icon');
  if (icon) icon.className = isPrivacyMode ? 'fas fa-eye-slash' : 'fas fa-eye';
}

export function togglePrivacyMode() {
  togglePrivacyPreference();
  updatePrivacyControl();
  window.refreshActiveViews?.({ maskOtherViews: isPrivacyMode });
  if (document.getElementById('search-modal-overlay')?.classList?.contains('open')) window.performGlobalSearch?.();
}

export function maskCurrency(input) {
  let value = input.value.replace(/\D/g, '');
  if (value === '') {
    input.value = '';
    return;
  }
  value = (parseInt(value, 10) / 100).toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  input.value = value;
}

export function parseCurrency(valString) {
  if (!valString) return 0;
  if (typeof valString === 'number') return valString;
  return Number(valString.replace(/\./g, '').replace(',', '.'));
}

export function formatForInput(num) {
  if (num === null || num === undefined || isNaN(num)) return '';
  return Number(num).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function updateSortIcons(activeCol, isAsc) {
  const valueSort = document.querySelector?.('[data-sort-value]');
  if (valueSort) valueSort.disabled = isPrivacyMode;
  document.querySelectorAll('.sort-icon').forEach((icon) => {
    icon.className = 'fas fa-sort sort-icon';
    icon.style.opacity = '0.3';
  });

  const colMap = { date: 0, desc: 1, cat: 2, val: 3 };
  const ths = document.querySelectorAll('#table-variable th');
  ths.forEach(th => th.removeAttribute('aria-sort'));
  if (ths[colMap[activeCol]]) {
    ths[colMap[activeCol]].setAttribute('aria-sort', isAsc ? 'ascending' : 'descending');
    const icon = ths[colMap[activeCol]].querySelector('.sort-icon');
    if (icon) {
      icon.className = isAsc ? 'fas fa-sort-up sort-icon' : 'fas fa-sort-down sort-icon';
      icon.style.opacity = '1';
      icon.style.color = 'var(--primary)';
    }
  }

  const mobileIcon = document.getElementById('mobile-sort-icon');
  if (mobileIcon && activeCol === 'date') {
    mobileIcon.className = isAsc ? 'fas fa-sort-amount-down' : 'fas fa-sort-amount-up';
    mobileIcon.style.color = 'var(--primary)';
    mobileIcon.parentElement.style.borderColor = 'var(--primary)';
  }
}

export function scrollToAndHighlight(id, type, opts = {}) {
  const { ensureSectionOpen } = opts;
  if (typeof ensureSectionOpen === 'function') ensureSectionOpen(type);

  setTimeout(() => {
    const row = document.getElementById(`row-${id}`);
    if (row) {
      row.scrollIntoView({ behavior: 'smooth', block: 'center' });
      row.classList.add('highlight-new');
      setTimeout(() => row.classList.remove('highlight-new'), 2100);
    }
  }, 350);
}

export async function setupUI({ viewState, updateCalculations } = {}) {
  const hoje = new Date();
  // Cada abertura de conta/demonstração começa no período atual.
  setSelectedYear(hoje.getFullYear());
  const nomeMes = MONTHS[hoje.getMonth()];

  const select = document.getElementById('month-select');
  if (select) select.value = nomeMes;

  const labelMenu = document.getElementById('sidebar-month-label');
  if (labelMenu) {
    const mesCapitalizado = nomeMes === 'marco' ? 'Março' : nomeMes.charAt(0).toUpperCase() + nomeMes.slice(1);
    labelMenu.innerText = `Gestão de ${mesCapitalizado}`;
  }

  updatePrivacyControl();

  if (document.getElementById('view-dashboard').classList.contains('active')) {
    // Garante que o template esteja no DOM antes de renderizar
    await ensureViewTemplateLoaded('dashboard');
    renderDashboard();
  } else if (document.getElementById('view-monthly').classList.contains('active')) {
    await ensureViewTemplateLoaded('monthly');
    renderMonthly({ viewState, updateCalculations });
  } else if (document.getElementById('view-cards').classList.contains('active')) {
    await ensureViewTemplateLoaded('cards');
    renderCards();
  } else {
    await ensureViewTemplateLoaded('goals');
    renderGoals();
  }
}


export async function ensureInitialTemplatesLoaded() {
  await ensureModalsLoaded();
  // carrega o template inicial (dashboard por padrão)
  await ensureViewTemplateLoaded('dashboard');
}

function renderPaymentAgenda() {
  const list = document.getElementById('payment-agenda-list');
  if (!list?.querySelectorAll) return;
  const { through, dated, undated } = paymentAgenda(db);
  const items = [...dated, ...undated];
  document.getElementById('payment-agenda-horizon').textContent =
    `Atrasados e próximos 30 dias, até ${formatDueDate(through)}. A agenda usa a data de hoje.`;
  document.getElementById('payment-agenda-empty').hidden = items.length > 0;

  const hadFocus = list.contains(document.activeElement);
  const row = (item, index) => {
    const invoice = item.type === 'invoice';
    const period = MONTHS[item.month].replace('marco', 'março');
    const kind = invoice ? 'Fatura' : 'Despesa fixa';
    const due = item.dueDate ? ` · ${formatDueDate(item.dueDate)}` : '';
    const description = escapeHTML(item.description || kind);
    const action = invoice ? 'Pagar fatura' : 'Marcar como paga';
    return `<li class="agenda-item">
      <div class="agenda-item-info">
        <strong>${description}</strong>
        <small>${kind} · ${period} de ${item.year}</small>
        <span class="agenda-status${item.status === 'Vencido' ? ' agenda-overdue' : ''}">${item.status}${due}</span>
      </div>
      <div class="agenda-item-action">
        <strong>${formatBRL(item.value)}</strong>
        <button type="button" class="btn-cancel" data-agenda-index="${index}" aria-label="${action} · ${description}, ${period} de ${item.year}">${action}</button>
      </div>
    </li>`;
  };

  const showUndated = list.querySelector('details')?.open;
  list.innerHTML = `${dated.length ? `<ul class="agenda-list">${dated.map(row).join('')}</ul>` : ''}
    ${undated.length ? `<details ${showUndated ? 'open' : ''}>
      <summary>Sem vencimento (${undated.length})</summary>
      <p>Cadastre um vencimento na despesa ou no cartão para incluir estes pagamentos no calendário.</p>
      <ul class="agenda-list">${undated.map((item, index) => row(item, dated.length + index)).join('')}</ul>
    </details>` : ''}`;

  list.querySelectorAll('[data-agenda-index]').forEach(button => {
    const { type, year, month, id } = items[Number(button.dataset.agendaIndex)];
    button.onclick = async () => {
      if (button.getAttribute('aria-disabled') === 'true') return;
      button.setAttribute('aria-disabled', 'true');
      try {
        if (type === 'invoice') await window.payInvoiceForPeriod(id, year, month);
        else await window.markFixedPaid(year, month, id);
      } finally {
        button.removeAttribute('aria-disabled');
      }
    };
  });
  if (hadFocus) document.getElementById('payment-agenda-title').focus();
}

export function renderDashboard() {
  const guideVisible = renderOnboarding();
  renderPaymentAgenda();
  const month = document.getElementById('month-select').value;
  const monthIndex = MONTHS.indexOf(month);
  const empty = document.getElementById('dashboard-empty');
  if (empty) {
    const entries = db.years?.[selectedYear]?.months?.[month];
    empty.hidden = guideVisible || hasTransactions(entries);
    if (!empty.hidden) {
      const hasHistory = Object.values(db.years || {}).some(year =>
        Object.values(year.months || {}).some(hasTransactions)
      );
      document.getElementById('dashboard-empty-title').textContent = hasHistory
        ? 'Nenhum lançamento neste mês' : 'Cadastre seu primeiro lançamento';
    }
  }
  const summary = monthlySummary(db, selectedYear, monthIndex);
  const annual = annualSummary(db, selectedYear);
  const monthLabel = monthIndex === 2 ? 'Março' : MONTHS[monthIndex].replace(/^./, c => c.toUpperCase());
  document.getElementById('dashboard-period').innerText = monthLabel + ' de ' + selectedYear;
  document.getElementById('annual-chart-title').innerText = 'Resumo de ' + selectedYear;
  const { income, cashExpenses, result } = annual.recorded;
  const rate = income > 0 ? ((result / income) * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) : null;
  document.getElementById('annual-income').innerText = formatBRL(income);
  document.getElementById('annual-expenses').innerText = formatBRL(cashExpenses);
  document.getElementById('annual-result').innerText = formatBRL(result);
  document.getElementById('annual-savings-rate').innerText = isPrivacyMode || rate !== null ? formatPercent(rate) : '—';
  document.getElementById('kpi-previous-balance').innerText = formatBRL(summary.previousBalance);
  document.getElementById('kpi-fixed-pending').innerText = formatBRL(summary.fixedPending);
  document.getElementById('kpi-credit-outstanding').innerText = formatBRL(summary.creditOutstanding);
  const totalInc = summary.income, totalExpPaid = summary.cashExpenses;
  const labels = MONTHS.map(month => month.slice(0, 3).toUpperCase());
  const dInc = annual.months.map(month => month.income);
  const dExp = annual.months.map(month => month.cashExpenses);
  document.getElementById('kpi-total-inc').innerText = formatBRL(totalInc);
  document.getElementById('kpi-total-exp').innerText = formatBRL(totalExpPaid);

  const balanceReal = summary.balance;
  const balanceCommitted = summary.projectedBalance;

  document.getElementById('kpi-total-balance').innerText = formatBRL(balanceReal);

  const kpiCommitted = document.getElementById('kpi-committed-balance');
  if (kpiCommitted) {
    kpiCommitted.innerText = formatBRL(balanceCommitted);
    kpiCommitted.style.color = !isPrivacyMode && balanceCommitted < 0 ? 'var(--danger)' : 'var(--primary)';
  }

  document.getElementById('dashboard-chart-content').hidden = isPrivacyMode;
  document.getElementById('dashboard-chart-privacy').hidden = !isPrivacyMode;
  if (window.mainChartInst) { window.mainChartInst.destroy(); window.mainChartInst = null; }
  document.querySelectorAll('#custom-legend button').forEach(button => {
    button.classList.remove('hidden'); button.setAttribute('aria-pressed', 'true');
  });
  if (isPrivacyMode) return;

  const chartCanvas = document.getElementById('mainChart');
  if (chartCanvas) {
    const ctx = chartCanvas.getContext('2d');
    window.mainChartInst = new Chart(ctx, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            type: 'line',
            label: 'Resultado do mês',
            data: dInc.map((v, i) => v - dExp[i]),
            borderColor: '#fbbf24',
            backgroundColor: '#fbbf24',
            borderWidth: 2,
            tension: 0.4,
            pointBackgroundColor: '#0f172a',
            order: 0,
          },
          {
            type: 'bar',
            label: 'Entradas',
            data: dInc,
            backgroundColor: 'rgba(52, 211, 153, 0.8)',
            borderRadius: 4,
            order: 1,
          },
          {
            type: 'bar',
            label: 'Saídas pagas',
            data: dExp,
            backgroundColor: 'rgba(248, 113, 113, 0.8)',
            borderRadius: 4,
            order: 2,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: {
            display: false,
            position: 'top',
            labels: { color: '#94a3b8', usePointStyle: true, boxWidth: 8 },
          },
          tooltip: {
            callbacks: {
              label: function (context) {
                return ` ${context.dataset.label}: ${formatBRL(context.raw)}`;
              },
            },
          },
        },
        scales: {
          y: { grid: { color: 'rgba(255,255,255,0.05)' }, ticks: { color: '#94a3b8' } },
          x: { grid: { display: false }, ticks: { color: '#94a3b8' } },
        },
      },
    });
  }
}

export function renderMonthly({ viewState, updateCalculations } = {}) {
  const m = document.getElementById('month-select').value;

  const nomeExibicao = m === 'marco' ? 'MARÇO' : m.toUpperCase();

  const header = document.getElementById('header-month-display');
  if (header) header.innerText = nomeExibicao;
  const card = document.getElementById('month-name-display');
  if (card) card.innerText = nomeExibicao;

  // A ordem por valor também indica quais valores são maiores.
  if (isPrivacyMode && viewState?.sortCol === 'val') {
    viewState = { ...viewState, sortCol: 'date', sortAsc: true };
  }
  updateCategoryDropdown(m, viewState);
  renderTableRows(m, 'fixed', viewState);
  renderTableRows(m, 'variable', viewState);
  renderTableRows(m, 'income', viewState);
  updateSortIcons(viewState?.sortCol || 'date', viewState?.sortAsc ?? true);

  if (typeof updateCalculations === 'function') updateCalculations();
  renderSectionChart('fixed');
  renderSectionChart('variable');
}

function hasTransactions(month) {
  return Boolean(month?.fixed?.length || month?.variable?.length || month?.income?.length);
}

function updateCategoryDropdown(month, viewState = {}) {
  const months = getMonths();
  const listVar = months[month].variable;
  const catsVar = new Set(['all']);

  listVar.forEach((item) => {
    if (item.cat) {
      const catUpper = item.cat.toUpperCase().trim();
      if (catUpper !== 'RECEITA' && catUpper !== 'SALÁRIO') catsVar.add(catUpper);
    }
  });

  const selectVar = document.getElementById('filter-category');
  if (selectVar) {
    const currentSelection = viewState.filter || 'all';
    catsVar.add(currentSelection);
    selectVar.innerHTML = '';
    catsVar.forEach((c) => {
      const opt = document.createElement('option');
      opt.value = c;
      opt.innerText = c === 'all' ? 'Todas as Categorias' : c;
      selectVar.appendChild(opt);
    });
    selectVar.value = currentSelection;
  }

  const listFixed = months[month].fixed;
  const catsFixed = new Set(['all']);

  listFixed.forEach((item) => {
    if (item.cat) catsFixed.add(item.cat.toUpperCase().trim());
  });

  const selectFixed = document.getElementById('filter-category-fixed');
  if (selectFixed) {
    const currentFixedSelection = viewState.filterFixed || 'all';
    catsFixed.add(currentFixedSelection);
    selectFixed.innerHTML = '';
    catsFixed.forEach((c) => {
      const opt = document.createElement('option');
      opt.value = c;
      opt.innerText = c === 'all' ? 'Todas as Categorias' : c;
      selectFixed.appendChild(opt);
    });
    selectFixed.value = currentFixedSelection;
  }
}

function dueDateLabel(value) {
  const date = formatDueDate(value);
  return date ? `<small class="transaction-due">Vence em ${date}</small>` : '';
}

export function renderTableRows(month, type, viewState = {}) {
  const originalList = getMonths()[month][type];
  let tbody;

  if (type === 'fixed') {
    tbody = document.getElementById('tbody-fixed');
    tbody.innerHTML = '';

    let displayList = [...originalList];

    if (viewState.filterFixed && viewState.filterFixed !== 'all') {
      displayList = displayList.filter(
        (item) => (item.cat || '').toUpperCase().trim() === viewState.filterFixed,
      );
    }

    const totalFixedFiltered = displayList.reduce((sum, item) => sum + Number(item.val), 0);
    document.getElementById('total-fixed').innerText = formatBRL(totalFixedFiltered);

    transactionPage(displayList,month,type,viewState,tbody).forEach((item) => {
      const tr = document.createElement('tr');
      tr.id = `row-${item.id}`;
      const realIndex = originalList.indexOf(item);

      tr.innerHTML = `
                <td>
                    <button type="button" aria-label="${escapeHTML(item.desc || 'Despesa')} paga" aria-pressed="${Boolean(item.paid)}" class="status-badge ${item.paid ? 'status-paid' : 'status-pending'}" onclick="toggleStatus('${month}', ${realIndex}, this)">
                        <i class="fas ${item.paid ? 'fa-check' : 'fa-clock'}"></i> ${item.paid ? 'PAGO' : 'PEND'}
                    </button>
                </td>
                <td>${escapeHTML(item.desc)}${dueDateLabel(dueDateInMonth(selectedYear, MONTHS.indexOf(month), item.dueDay))}</td>
                <td><span class="status-badge status-pending" style="background:rgba(255, 255, 255, 0.05); color:var(--text-muted)">${escapeHTML((item.cat || 'GERAL').toUpperCase().trim())}</span></td>
                <td>${formatBRL(item.val)}</td>
                <td>
                    <div style="display:flex; gap:10px;">
                        <button type="button" class="btn-icon" data-edit-transaction aria-label="Editar ${escapeHTML(item.desc || 'lançamento')}" title="Editar lançamento" onclick="openTransactionModal('fixed', ${item.id})"><i class="fas fa-pencil-alt"></i></button>
                        <button class="btn-icon btn-icon-danger" aria-label="Excluir ${escapeHTML(item.desc || 'lançamento')}" title="Excluir lançamento" onclick="delRow('${month}', 'fixed', ${realIndex})"><i class="fas fa-trash"></i></button>
                    </div>
                </td>
            `;
      tbody.appendChild(tr);
    });
  } else if (type === 'variable') {
    tbody = document.getElementById('tbody-variable');
    tbody.innerHTML = '';

    let displayList = originalList.map((item, index) => ({ ...item, originalIndex: index }));

    if (viewState.filter && viewState.filter !== 'all') {
      displayList = displayList.filter(
        (item) => (item.cat || '').toUpperCase().trim() === viewState.filter,
      );
    }

    const totalVarFiltered = displayList.reduce((sum, item) => sum + Number(item.val), 0);
    document.getElementById('total-variable').innerText = formatBRL(totalVarFiltered);

    displayList.sort((a, b) => {
      let valA = a[viewState.sortCol];
      let valB = b[viewState.sortCol];
      if (viewState.sortCol === 'val') {
        valA = Number(valA);
        valB = Number(valB);
      } else {
        valA = (valA || '').toString().toLowerCase();
        valB = (valB || '').toString().toLowerCase();
      }

      if (valA < valB) return viewState.sortAsc ? -1 : 1;
      if (valA > valB) return viewState.sortAsc ? 1 : -1;
      return 0;
    });

    transactionPage(displayList,month,type,viewState,tbody).forEach((item) => {
      const dateDisplay = item.date ? new Date(item.date).toLocaleDateString('pt-BR', { timeZone: 'UTC' }) : '-';
      const tr = document.createElement('tr');
      tr.id = `row-${item.id}`;
      tr.innerHTML = `
                <td>${dateDisplay}</td>
                <td>${escapeHTML(item.desc)}</td>
                <td><span class="status-badge status-pending" style="background:rgba(251, 191, 36, 0.1); color:var(--primary)">${escapeHTML((item.cat || 'GERAL').toUpperCase().trim())}</span></td>
                <td>${formatBRL(item.val)}</td>
                <td>
                    <div style="display:flex; gap:10px;">
                        <button type="button" class="btn-icon" data-edit-transaction aria-label="Editar ${escapeHTML(item.desc || 'lançamento')}" title="Editar lançamento" onclick="openTransactionModal('variable', ${item.id})"><i class="fas fa-pencil-alt"></i></button>
                        <button class="btn-icon btn-icon-danger" aria-label="Excluir ${escapeHTML(item.desc || 'lançamento')}" title="Excluir lançamento" onclick="delRow('${month}', 'variable', ${item.originalIndex})"><i class="fas fa-trash"></i></button>
                    </div>
                </td>
            `;
      tbody.appendChild(tr);
    });
  } else {
    tbody = document.getElementById('tbody-income');
    tbody.innerHTML = '';

    const totalInc = originalList.reduce((sum, item) => sum + Number(item.val), 0);
    document.getElementById('total-income').innerText = formatBRL(totalInc);

    transactionPage(originalList,month,type,viewState,tbody).forEach((item) => {
      const idx=originalList.indexOf(item);
      const tr = document.createElement('tr');
      tr.id = `row-${item.id}`;
      tr.innerHTML = `
                <td>${escapeHTML(item.desc)}</td>
                <td style="color:var(--success)">${formatBRL(item.val)}</td>
                <td>
                    <div style="display:flex; gap:10px;">
                        <button type="button" class="btn-icon" data-edit-transaction aria-label="Editar ${escapeHTML(item.desc || 'lançamento')}" title="Editar lançamento" onclick="openTransactionModal('income', ${item.id})"><i class="fas fa-pencil-alt"></i></button>
                        <button class="btn-icon btn-icon-danger" aria-label="Excluir ${escapeHTML(item.desc || 'lançamento')}" title="Excluir lançamento" onclick="delRow('${month}', 'income', ${idx})"><i class="fas fa-trash"></i></button>
                    </div>
                </td>
            `;
      tbody.appendChild(tr);
    });
  }
}

export function updateCategoryChart(data) {
  const canvas = document.getElementById('catChart');
  if (!canvas) return;
  window.catChartInst?.destroy();
  window.catChartInst = null;
  canvas.hidden = isPrivacyMode;
  if (isPrivacyMode) return;

  const cats = {};
  data.variable.forEach((v) => {
    const c = v.cat || 'Outros';
    cats[c] = (cats[c] || 0) + Number(v.val);
  });

  const ctx = canvas.getContext('2d');

  window.catChartInst = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: Object.keys(cats),
      datasets: [
        {
          data: Object.values(cats),
          backgroundColor: [
            '#fbbf24',
            '#34d399',
            '#f87171',
            '#60a5fa',
            '#a78bfa',
            '#fb923c',
            '#2dd4bf',
            '#f472b6',
            '#38bdf8',
            '#c084fc',
            '#a3e635',
            '#22d3ee',
            '#e879f9',
            '#fb7185',
            '#94a3b8',
          ],
          borderColor: '#ffffff',
          borderWidth: 1.7,
          hoverOffset: 4,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { 
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: function(context) {
              return ` ${context.label}: ${formatBRL(context.raw)}`;
            }
          }
        }
      },
      cutout: '70%',
    },
  });
}

export function renderGoals() {
  const container = document.getElementById('goals-container');
  container.innerHTML = '';
  if (db.goals.length === 0) {
    container.innerHTML = `<div class="view-state"><h3>Nenhuma meta cadastrada</h3><p>Crie uma meta para acompanhar quanto falta para atingir seu objetivo.</p><button type="button" class="btn-cancel" onclick="openGoalModal()">Criar meta</button></div>`;
    return;
  }
  db.goals.forEach((g) => {
    const pct = Math.min(100, (g.current / g.target) * 100).toFixed(1);
    const remaining = g.target - g.current;
    let suggestionHTML = '';
    if (!isPrivacyMode && g.date && remaining > 0) {
      const today = new Date();
      const deadline = new Date(g.date);
      const months = (deadline.getFullYear() - today.getFullYear()) * 12 + (deadline.getMonth() - today.getMonth());
      if (months > 0) {
        suggestionHTML = `<div class="suggestion-pill"><i class="fas fa-piggy-bank"></i> Guarde <b>${formatBRL(remaining / months)}</b> /mês</div>`;
      } else {
        suggestionHTML = `<div class="suggestion-pill" style="color:var(--danger); border-color:var(--danger); background:rgba(248,113,113,0.1)">Prazo Vencido!</div>`;
      }
    } else if (!isPrivacyMode && remaining <= 0) {
      suggestionHTML = `<div class="suggestion-pill" style="color:var(--primary); background:rgba(251,191,36,0.1)">Concluído!</div>`;
    }

    const card = document.createElement('div');
    card.className = 'goal-card';
    card.innerHTML = `
            <div class="card-actions">
                <button class="btn-icon" aria-label="Editar meta" title="Editar meta" onclick="openGoalModal(${g.id})"><i class="fas fa-pencil-alt"></i></button>
                <button class="btn-icon btn-icon-danger" aria-label="Excluir meta" title="Excluir meta" onclick="deleteGoal(${g.id})"><i class="fas fa-trash"></i></button>
            </div>
            <div>
                <div class="goal-icon-bg"><i class="fas ${g.icon || 'fa-bullseye'}"></i></div>
                <div class="goal-info">
                    <div><div class="goal-name">${escapeHTML(g.name)}</div><div class="goal-deadline">${g.date ? new Date(g.date).toLocaleDateString('pt-BR', { timeZone: 'UTC' }) : 'Sem prazo'}</div></div>
                    <div style="font-weight:bold; color:var(--primary);">${formatPercent(pct)}</div>
                </div>
            </div>
            <div>
                ${isPrivacyMode ? '' : `<div class="progress-bg"><div class="progress-fill" style="width: ${pct}%"></div></div>`}
                <div class="goal-stats" style="margin-top: 8px;"><span>${formatBRL(g.current)}</span><span>${formatBRL(g.target)}</span></div>
            </div>
            ${suggestionHTML}
        `;
    container.appendChild(card);
  });
}

export function renderCategoryChips(currentValue = null) {
  const container = document.getElementById('category-chips-container');
  const input = document.getElementById('trans-cat');
  container.innerHTML = '';
  const recent = Object.values(db.years || {}).flatMap(year =>
    Object.values(year.months || {}).flatMap(month => [...(month.fixed || []), ...(month.variable || [])])
  ).sort((a, b) => Number(b.id) - Number(a.id));
  const names = [...new Set(recent.map(item => String(item.cat || '').trim().toUpperCase()).filter(Boolean))].slice(0, 5);
  const categories = [
    ...names.map(name => ({ name, icon: 'fa-history' })),
    ...DEFAULT_CATEGORIES.filter(category => !names.includes(category.name)),
  ];
  categories.forEach((cat) => {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'chip';
    if (currentValue === cat.name) chip.classList.add('active');
    chip.setAttribute('aria-pressed', String(currentValue === cat.name));
    chip.innerHTML = `<i class="fas ${cat.icon}" aria-hidden="true"></i> ${escapeHTML(cat.name)}`;
    chip.onclick = () => {
      input.value = cat.name;
      container.querySelectorAll('.chip').forEach(option => {
        option.classList.toggle('active', option === chip);
        option.setAttribute('aria-pressed', String(option === chip));
      });
    };
    container.appendChild(chip);
  });
  input.oninput = function () {
    const val = this.value;
    container.querySelectorAll('.chip').forEach(chip => {
      const selected = chip.innerText.trim() === val;
      chip.classList.toggle('active', selected);
      chip.setAttribute('aria-pressed', String(selected));
    });
  };
}

export function renderCards() {
  const container = document.getElementById('cards-container');
  container.innerHTML = '';
  if (renderInvoiceDetails()) return;

  const currentMonthName = document.getElementById('month-select').value;
  const currentIdx = MONTHS.indexOf(currentMonthName);
  if (!db.cards || db.cards.length === 0) {
    container.innerHTML =
      '<div class="view-state"><h3>Nenhum cartão cadastrado</h3><p>Adicione um cartão para registrar compras no crédito e acompanhar a fatura.</p><button type="button" class="btn-cancel" onclick="openCardModal()">Adicionar cartão</button></div>';
    return;
  }

  db.cards.forEach((card) => {
    const closingDay = Number(card.closing) || 31;
    const invoiceDue = cardInvoiceDueDate(card, selectedYear, currentIdx);
    const invoice = cardInvoice(db, card, selectedYear, currentIdx);
    const invoiceTotal = invoice.total;
    const available = invoice.available;
    const pct = card.limit > 0 ? Math.min(100, (invoiceTotal / card.limit) * 100) : 0;
    const progressColor = available < 0 ? 'var(--danger)' : '#fff';

    const cardEl = document.createElement('div');
    cardEl.className = 'credit-card-widget';
    cardEl.style.background = `linear-gradient(135deg, ${card.color}, #000)`;

    cardEl.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:start;">
                <div style="font-weight:bold; font-size:1.1rem; text-shadow: 0 2px 4px rgba(0,0,0,0.5);">${escapeHTML(card.name)}</div>
                <div style="display:flex; gap: 8px;">
                    <button onclick="openCardModal('${card.id}')" class="btn-card-action" title="Editar"><i class="fas fa-pencil-alt"></i></button>
                    <button onclick="deleteCard('${card.id}')" class="btn-card-action btn-icon-danger" aria-label="Excluir cartão" title="Excluir cartão"><i class="fas fa-trash"></i></button>
                </div>
            </div>
            <div style="margin-top:20px;">
                <div style="font-size:0.8rem; opacity:0.9;">
                    Fatura de ${currentMonthName === 'marco' ? 'Março' : currentMonthName.charAt(0).toUpperCase() + currentMonthName.slice(1)}
                    <br><span style="font-size:0.7rem; opacity:0.7;">(Fecha dia ${closingDay})</span>
                    ${dueDateLabel(invoiceDue)}
                </div>
                <div style="font-size:1.5rem; font-weight:bold; text-shadow: 0 2px 4px rgba(0,0,0,0.5);">${formatBRL(invoiceTotal)}</div>
            </div>
            <div style="margin-top:15px;">
                <div style="display:flex; justify-content:space-between; font-size:0.7rem; margin-bottom:5px; opacity: 0.9;">
                    <span>Fatura: ${formatPercent(pct.toFixed(0))} do Limite</span>
                    <span>Disp: ${formatBRL(available)}</span>
                </div>
                ${isPrivacyMode ? '' : `<div class="progress-bg" style="background: rgba(255,255,255,0.2);">
                    <div class="progress-fill" style="width:${pct}%; background:${progressColor}; box-shadow: 0 0 10px rgba(255,255,255,0.5);"></div>
                </div>`}
            </div>
            <div class="card-invoice-actions">
                <button type="button" class="btn-cancel" data-invoice-card>Ver fatura</button>
                <button type="button" class="btn-save btn-pay-invoice" ${invoiceTotal > 0 ? '' : 'disabled'}>
                    <i class="fas fa-wallet" aria-hidden="true"></i> Pagar fatura
                </button>
            </div>
        `;
    cardEl.querySelector('.btn-pay-invoice').onclick = () => window.payInvoice(card.id);
    const detailButton = cardEl.querySelector('[data-invoice-card]');
    detailButton.dataset.invoiceCard = card.id;
    detailButton.setAttribute('aria-label', `Ver fatura de ${card.name}`);
    detailButton.onclick = () => openInvoiceDetails(card.id);
    container.appendChild(cardEl);
  });
}

export function renderSectionChart(type) {
  const chartArea = document.getElementById(`chart-area-${type}`);
  if (!chartArea) return;
  destroySectionChart(type);
  const canvas = document.getElementById(`chart-${type}`);
  canvas.hidden = isPrivacyMode;
  document.getElementById(`chart-privacy-${type}`).hidden = !isPrivacyMode;
  chartArea.classList.toggle('privacy-chart-hidden', isPrivacyMode);
  if (isPrivacyMode || !chartArea.classList.contains('show')) return;

  const ctx = canvas.getContext('2d');
  const currentMonth = document.getElementById('month-select').value;

  const list = getMonths()[currentMonth][type] || [];
  const grouped = {};
  list.forEach((item) => {
    if (!item.cat) return;
    const catUpper = item.cat.toUpperCase().trim();
    if (catUpper === 'RECEITA' || catUpper === 'SALÁRIO') return;
    const cat = catUpper || 'GERAL';
    grouped[cat] = (grouped[cat] || 0) + Math.abs(Number(item.val));
  });

  const labels = Object.keys(grouped);
  const dataValues = Object.values(grouped);

  if (labels.length === 0) return;

  const colors = [
    '#fbbf24',
    '#34d399',
    '#f87171',
    '#60a5fa',
    '#a78bfa',
    '#fb923c',
    '#2dd4bf',
    '#f472b6',
    '#38bdf8',
    '#c084fc',
    '#a3e635',
    '#22d3ee',
    '#e879f9',
    '#fb7185',
    '#94a3b8',
  ];

  sectionCharts[type] = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels,
      datasets: [
        {
          data: dataValues,
          backgroundColor: labels.map((_, i) => colors[i % colors.length]),
          borderWidth: 0,
          hoverOffset: 10,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'right',
          labels: { color: '#94a3b8', font: { family: 'Outfit', size: 11 }, boxWidth: 12 },
        },
        tooltip: {
          callbacks: {
            label: function (context) {
              return ` ${context.label}: ${formatBRL(context.raw)}`;
            },
          },
        },
      },
      layout: { padding: 0 },
      cutout: '65%',
    },
  });
}

