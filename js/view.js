import { db, MONTHS, getMonths, selectedYear, getAccumulatedBalanceUpToYear } from './model.js';
import { paginate, PAGE_SIZE } from './pagination.js';

const transactionPages = new Map();
function transactionPage(items, month, type, viewState, tbody) {
  const key=JSON.stringify([selectedYear,month,type,viewState.filter||'all',viewState.filterFixed||'all',viewState.sortCol,viewState.sortAsc]);
  let state=transactionPages.get(type);
  if(!state||state.key!==key)state={key,page:1};
  const result=paginate(items,state.page);
  Object.assign(state,{page:result.page,items,month,viewState});transactionPages.set(type,state);
  let controls=document.getElementById(`pagination-${type}`);
  if(!controls){controls=document.createElement('nav');controls.id=`pagination-${type}`;controls.className='transaction-pagination';tbody.closest('.table-container').after(controls);}
  const sectionName={fixed:'despesas fixas',variable:'gastos variáveis',income:'entradas'}[type];
  controls.setAttribute('aria-label',`Paginação de ${sectionName}`);
  controls.innerHTML=`<span class="pagination-count" aria-live="polite"><strong>${result.start}–${result.end}</strong> de ${result.total} registros</span><div class="pagination-navigation"><button type="button" data-page-direction="-1" ${result.page===1?'disabled':''} aria-label="Página anterior de ${sectionName}"><i class="fas fa-chevron-left" aria-hidden="true"></i><span>Anterior</span></button><span class="pagination-current">Página <strong>${result.page}</strong> de ${result.pages}</span><button type="button" data-page-direction="1" ${result.page===result.pages?'disabled':''} aria-label="Próxima página de ${sectionName}"><span>Próxima</span><i class="fas fa-chevron-right" aria-hidden="true"></i></button></div>`;
  controls.hidden=result.total===0;
  controls.querySelectorAll('button').forEach(button=>button.onclick=()=>{
    state.page+=Number(button.dataset.pageDirection);renderTableRows(month,type,viewState);
    const nextControls=document.getElementById(`pagination-${type}`);
    nextControls.querySelector(`button[data-page-direction="${button.dataset.pageDirection}"]:not(:disabled)`)?.focus({preventScroll:true});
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

// Cache simples de templates já carregados
const loadedTemplates = new Set();

export async function loadTemplate(containerId, templatePath) {
  const container = document.getElementById(containerId);
  if (!container) throw new Error(`Container não encontrado: ${containerId}`);

  const res = await fetch(templatePath, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`Falha ao carregar template: ${templatePath}`);

  container.innerHTML = await res.text();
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
export let isPrivacyMode = localStorage.getItem('privacyMode') !== 'false'; // Padrão: true
let privacyBypass = false;

export function togglePrivacyMode() {
  isPrivacyMode = !isPrivacyMode;
  localStorage.setItem('privacyMode', isPrivacyMode);

  const icon = document.getElementById('privacy-icon');
  if (icon) {
    icon.className = isPrivacyMode ? 'fas fa-eye-slash' : 'fas fa-eye';
  }

  if (typeof window.refreshActiveViews === 'function') {
    window.refreshActiveViews();
  }
}

export function setPrivacyBypass(val) {
  privacyBypass = val;
}

export function formatBRL(val) {
  if (isPrivacyMode && !privacyBypass) {
    return 'R$ •••••';
  }
  return Number(val).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export function formatPercent(val) {
  if (isPrivacyMode && !privacyBypass) {
    return '•••%';
  }
  return `${val}%`;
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
  document.querySelectorAll('.sort-icon').forEach((icon) => {
    icon.className = 'fas fa-sort sort-icon';
    icon.style.opacity = '0.3';
  });

  const colMap = { date: 0, desc: 1, cat: 2, val: 3 };
  const ths = document.querySelectorAll('#table-variable th');
  if (ths[colMap[activeCol]]) {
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
  const pagination=transactionPages.get(type);
  if(pagination){
    const index=pagination.items.findIndex(item=>item.id===id);
    if(index>=0){pagination.page=Math.floor(index/PAGE_SIZE)+1;renderTableRows(pagination.month,type,pagination.viewState);}
  }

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
  const isCurrentYear = selectedYear === hoje.getFullYear();
  // Se for o ano atual seleciona o mês corrente; para outros anos inicia em janeiro
  const nomeMes = isCurrentYear ? MONTHS[hoje.getMonth()] : 'janeiro';

  const select = document.getElementById('month-select');
  if (select) select.value = nomeMes;

  const labelMenu = document.getElementById('sidebar-month-label');
  if (labelMenu) {
    const mesCapitalizado = nomeMes === 'marco' ? 'Março' : nomeMes.charAt(0).toUpperCase() + nomeMes.slice(1);
    labelMenu.innerText = `Gestão de ${mesCapitalizado}`;
  }

  // Define o ícone inicial do modo privacidade
  const privacyIcon = document.getElementById('privacy-icon');
  if (privacyIcon) {
    privacyIcon.className = isPrivacyMode ? 'fas fa-eye-slash' : 'fas fa-eye';
  }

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

export function renderDashboard() {
  let totalInc = 0,
    totalExpPaid = 0,
    totalExpCommitted = 0;
  const labels = [];
  const dInc = [];
  const dExp = [];

  const thisYear = new Date().getFullYear();
  const isPastYear = selectedYear < thisYear;
  const isFutureYear = selectedYear > thisYear;
  // Para ano passado: contabiliza todos os 12 meses
  // Para ano atual: contabiliza até o mês corrente
  // Para ano futuro: não contabiliza nada (todos os dados são projeção)
  const currentMonthIndex = isPastYear ? 12 : (isFutureYear ? -1 : new Date().getMonth());

  const months = getMonths();
  MONTHS.forEach((m, index) => {
    const d = months[m];
    const inc = d.income.reduce((a, b) => a + Number(b.val), 0);

    const varTotal = d.variable.reduce((a, b) => a + Number(b.val), 0);

    const fixedPaid = d.fixed.filter((x) => x.paid).reduce((a, b) => a + Number(b.val), 0);
    const fixedTotal = d.fixed.reduce((a, b) => a + Number(b.val), 0);

    const expPaid = fixedPaid + varTotal;
    const expCommitted = fixedTotal + varTotal;

    if (index < currentMonthIndex) {
      // Meses passados: usa despesa efetivamente paga (realizada)
      totalInc += inc;
      totalExpPaid += expPaid;
      totalExpCommitted += expPaid;
    } else if (index === currentMonthIndex) {
      // Mês atual: usa projeção (fixos totais + variáveis) para o comprometido
      totalInc += inc;
      totalExpPaid += expPaid;
      totalExpCommitted += expCommitted;
    }

    labels.push(m.substr(0, 3).toUpperCase());
    dInc.push(inc);
    dExp.push(expPaid);
  });

  document.getElementById('kpi-total-inc').innerText = formatBRL(totalInc);
  document.getElementById('kpi-total-exp').innerText = formatBRL(totalExpPaid);

  const previousYearsBalance = getAccumulatedBalanceUpToYear(selectedYear);
  const balanceReal = previousYearsBalance + totalInc - totalExpPaid;
  const balanceCommitted = previousYearsBalance + totalInc - totalExpCommitted;

  document.getElementById('kpi-total-balance').innerText = formatBRL(balanceReal);

  const kpiCommitted = document.getElementById('kpi-committed-balance');
  if (kpiCommitted) {
    kpiCommitted.innerText = formatBRL(balanceCommitted);
    kpiCommitted.style.color = balanceCommitted < 0 ? 'var(--danger)' : 'var(--primary)';
  }

  const rate = totalInc > 0 ? ((balanceReal / totalInc) * 100).toFixed(1) : 0;
  document.getElementById('kpi-rate').innerHTML = `
        ${formatPercent(rate)}
        <div style="font-size: 0.8rem; font-weight: 400; color: var(--text-muted); margin-top: 5px;">
            ${formatBRL(balanceReal)}
        </div>
    `;

  const chartCanvas = document.getElementById('mainChart');
  if (chartCanvas) {
    const ctx = chartCanvas.getContext('2d');
    if (window.mainChartInst) window.mainChartInst.destroy();

    window.mainChartInst = new Chart(ctx, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            type: 'line',
            label: 'Saldo do Mês',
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
            label: 'Receitas',
            data: dInc,
            backgroundColor: 'rgba(52, 211, 153, 0.8)',
            borderRadius: 4,
            order: 1,
          },
          {
            type: 'bar',
            label: 'Despesas',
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
                return isPrivacyMode ? ` ${context.dataset.label}: R$ •••••` : ` ${context.dataset.label}: ${formatBRL(context.raw)}`;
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

  updateCategoryDropdown(m, viewState);
  renderTableRows(m, 'fixed', viewState);
  renderTableRows(m, 'variable', viewState);
  renderTableRows(m, 'income', viewState);

  if (typeof updateCalculations === 'function') updateCalculations();
  renderSectionChart('fixed');
  renderSectionChart('variable');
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
    const currentSelection = viewState.filter;
    selectVar.innerHTML = '';
    catsVar.forEach((c) => {
      const opt = document.createElement('option');
      opt.value = c;
      opt.innerText = c === 'all' ? 'Todas as Categorias' : c;
      selectVar.appendChild(opt);
    });
    selectVar.value = catsVar.has(currentSelection) ? currentSelection : 'all';
  }

  const listFixed = months[month].fixed;
  const catsFixed = new Set(['all']);

  listFixed.forEach((item) => {
    if (item.cat) catsFixed.add(item.cat.toUpperCase().trim());
  });

  const selectFixed = document.getElementById('filter-category-fixed');
  if (selectFixed) {
    const currentFixedSelection = viewState.filterFixed || 'all';
    selectFixed.innerHTML = '';
    catsFixed.forEach((c) => {
      const opt = document.createElement('option');
      opt.value = c;
      opt.innerText = c === 'all' ? 'Todas as Categorias' : c;
      selectFixed.appendChild(opt);
    });
    selectFixed.value = catsFixed.has(currentFixedSelection) ? currentFixedSelection : 'all';
  }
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
                    <div class="status-badge ${item.paid ? 'status-paid' : 'status-pending'}" onclick="toggleStatus('${month}', ${realIndex})">
                        <i class="fas ${item.paid ? 'fa-check' : 'fa-clock'}"></i> ${item.paid ? 'PAGO' : 'PEND'}
                    </div>
                </td>
                <td>${escapeHTML(item.desc)}</td>
                <td><span class="status-badge status-pending" style="background:rgba(255, 255, 255, 0.05); color:var(--text-muted)">${escapeHTML((item.cat || 'GERAL').toUpperCase().trim())}</span></td>
                <td>${formatBRL(item.val)}</td>
                <td>
                    <div style="display:flex; gap:10px;">
                        <button class="btn-icon" aria-label="Editar lançamento" title="Editar lançamento" onclick="openTransactionModal('fixed', ${item.id})"><i class="fas fa-pencil-alt"></i></button>
                        <button class="btn-icon btn-icon-danger" aria-label="Excluir lançamento" title="Excluir lançamento" onclick="delRow('${month}', 'fixed', ${realIndex})"><i class="fas fa-trash"></i></button>
                    </div>
                </td>
            `;
      tbody.appendChild(tr);
    });
  } else if (type === 'variable') {
    tbody = document.getElementById('tbody-variable');
    tbody.innerHTML = '';

    let displayList = originalList.map((item, index) => ({ ...item, originalIndex: index }));

    if (viewState.filter !== 'all') {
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
                        <button class="btn-icon" aria-label="Editar lançamento" title="Editar lançamento" onclick="openTransactionModal('variable', ${item.id})"><i class="fas fa-pencil-alt"></i></button>
                        <button class="btn-icon btn-icon-danger" aria-label="Excluir lançamento" title="Excluir lançamento" onclick="delRow('${month}', 'variable', ${item.originalIndex})"><i class="fas fa-trash"></i></button>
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
                        <button class="btn-icon" aria-label="Editar lançamento" title="Editar lançamento" onclick="openTransactionModal('income', ${item.id})"><i class="fas fa-pencil-alt"></i></button>
                        <button class="btn-icon btn-icon-danger" aria-label="Excluir lançamento" title="Excluir lançamento" onclick="delRow('${month}', 'income', ${idx})"><i class="fas fa-trash"></i></button>
                    </div>
                </td>
            `;
      tbody.appendChild(tr);
    });
  }
}

export function updateCategoryChart(data) {
  const cats = {};
  data.variable.forEach((v) => {
    const c = v.cat || 'Outros';
    cats[c] = (cats[c] || 0) + Number(v.val);
  });

  const canvas = document.getElementById('catChart');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (window.catChartInst) window.catChartInst.destroy();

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
              return isPrivacyMode ? ` ${context.label}: R$ •••••` : ` ${context.label}: ${formatBRL(context.raw)}`;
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
    container.innerHTML = `<div style="grid-column: 1 / -1; text-align: center; padding: 40px; opacity: 0.5;"><i class="fas fa-mountain" style="font-size: 3rem;"></i><p>Sem metas.</p></div>`;
    return;
  }
  db.goals.forEach((g) => {
    const pct = Math.min(100, (g.current / g.target) * 100).toFixed(1);
    const remaining = g.target - g.current;
    let suggestionHTML = '';
    if (g.date && remaining > 0) {
      const today = new Date();
      const deadline = new Date(g.date);
      const months = (deadline.getFullYear() - today.getFullYear()) * 12 + (deadline.getMonth() - today.getMonth());
      if (months > 0) {
        suggestionHTML = `<div class="suggestion-pill"><i class="fas fa-piggy-bank"></i> Guarde <b>${formatBRL(remaining / months)}</b> /mês</div>`;
      } else {
        suggestionHTML = `<div class="suggestion-pill" style="color:var(--danger); border-color:var(--danger); background:rgba(248,113,113,0.1)">Prazo Vencido!</div>`;
      }
    } else if (remaining <= 0) {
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
                    <div><div class="goal-name">${g.name}</div><div class="goal-deadline">${g.date ? new Date(g.date).toLocaleDateString('pt-BR', { timeZone: 'UTC' }) : 'Sem prazo'}</div></div>
                    <div style="font-weight:bold; color:var(--primary);">${formatPercent(pct)}</div>
                </div>
            </div>
            <div>
                <div class="progress-bg"><div class="progress-fill" style="width: ${pct}%"></div></div>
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
  DEFAULT_CATEGORIES.forEach((cat) => {
    const chip = document.createElement('div');
    chip.className = 'chip';
    if (currentValue === cat.name) chip.classList.add('active');
    chip.innerHTML = `<i class="fas ${cat.icon}"></i> ${cat.name}`;
    chip.onclick = () => {
      input.value = cat.name;
      document.querySelectorAll('.chip').forEach((c) => c.classList.remove('active'));
      chip.classList.add('active');
    };
    container.appendChild(chip);
  });
  input.onkeyup = function () {
    const val = this.value;
    const chips = document.querySelectorAll('.chip');
    chips.forEach((c) => {
      c.classList.remove('active');
      if (c.innerText.trim() === val) c.classList.add('active');
    });
  };
}

export function renderCards() {
  const container = document.getElementById('cards-container');
  container.innerHTML = '';

  const currentMonthName = document.getElementById('month-select').value;
  const currentIdx = MONTHS.indexOf(currentMonthName);
  const prevIdx = (currentIdx - 1 + 12) % 12;
  const prevMonthName = MONTHS[prevIdx];

  if (!db.cards || db.cards.length === 0) {
    container.innerHTML =
      '<p style="color:var(--text-muted); grid-column:1/-1; text-align:center; padding: 20px;">Nenhum cartão cadastrado.</p>';
    return;
  }

  db.cards.forEach((card) => {
    const closingDay = Number(card.closing) || 31;

    const months = getMonths();
    const prevMonthTotal = months[prevMonthName].variable
      .filter((item) => {
        if (item.method !== card.id) return false;
        if (!item.date) return false;
        const day = parseInt(item.date.split('-')[2]);
        return day > closingDay;
      })
      .reduce((sum, item) => sum + Number(item.val), 0);

    const currentMonthTotal = months[currentMonthName].variable
      .filter((item) => {
        if (item.method !== card.id) return false;
        if (!item.date) return false;
        const day = parseInt(item.date.split('-')[2]);
        return day <= closingDay;
      })
      .reduce((sum, item) => sum + Number(item.val), 0);

    const invoiceTotal = prevMonthTotal + currentMonthTotal;
    const available = card.limit - invoiceTotal;
    const pct = card.limit > 0 ? Math.min(100, (invoiceTotal / card.limit) * 100) : 0;
    const progressColor = available < 0 ? 'var(--danger)' : '#fff';

    const cardEl = document.createElement('div');
    cardEl.className = 'credit-card-widget';
    cardEl.style.background = `linear-gradient(135deg, ${card.color}, #000)`;

    cardEl.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:start;">
                <div style="font-weight:bold; font-size:1.1rem; text-shadow: 0 2px 4px rgba(0,0,0,0.5);">${card.name}</div>
                <div style="display:flex; gap: 8px;">
                    <button onclick="openCardModal('${card.id}')" class="btn-card-action" title="Editar"><i class="fas fa-pencil-alt"></i></button>
                    <button onclick="deleteCard('${card.id}')" class="btn-card-action btn-icon-danger" aria-label="Excluir cartão" title="Excluir cartão"><i class="fas fa-trash"></i></button>
                </div>
            </div>
            <div style="margin-top:20px;">
                <div style="font-size:0.8rem; opacity:0.9;">
                    Fatura de ${currentMonthName === 'marco' ? 'Março' : currentMonthName.charAt(0).toUpperCase() + currentMonthName.slice(1)}
                    <br><span style="font-size:0.7rem; opacity:0.7;">(Fecha dia ${closingDay})</span>
                </div>
                <div style="font-size:1.5rem; font-weight:bold; text-shadow: 0 2px 4px rgba(0,0,0,0.5);">${formatBRL(invoiceTotal)}</div>
            </div>
            <div style="margin-top:15px;">
                <div style="display:flex; justify-content:space-between; font-size:0.7rem; margin-bottom:5px; opacity: 0.9;">
                    <span>Fatura: ${formatPercent(pct.toFixed(0))} do Limite</span>
                    <span>Disp: ${formatBRL(available)}</span>
                </div>
                <div class="progress-bg" style="background: rgba(255,255,255,0.2);">
                    <div class="progress-fill" style="width:${pct}%; background:${progressColor}; box-shadow: 0 0 10px rgba(255,255,255,0.5);"></div>
                </div>
            </div>
            <div style="margin-top:15px; text-align:right;">
                <button onclick="payInvoice('${card.id}', ${invoiceTotal})" class="btn-pay-invoice">Pagar Fatura</button>
            </div>
        `;
    container.appendChild(cardEl);
  });
}

export function renderSectionChart(type) {
  const chartArea = document.getElementById(`chart-area-${type}`);
  if (!chartArea || !chartArea.classList.contains('show')) return;

  const ctx = document.getElementById(`chart-${type}`).getContext('2d');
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

  if (sectionCharts[type]) sectionCharts[type].destroy();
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
              return isPrivacyMode ? ` ${context.label}: R$ •••••` : ` ${context.label}: ${formatBRL(context.raw)}`;
            },
          },
        },
      },
      layout: { padding: 0 },
      cutout: '65%',
    },
  });
}

