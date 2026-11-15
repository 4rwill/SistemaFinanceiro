import { monthlySummary } from './finance.js';
// navigation.js — Lógica de Navegação, Filtros, Exportação/Importação e UI Toggles

import { db, setDb, selectedYear, MONTHS, getMonths, getAvailableYears, setSelectedYear } from './model.js';
import { saveChanges } from './save-controller.js';
import { openDialog, closeDialog } from './modal.js';
import { ensureViewTemplateLoaded, isTemplateLoaded, renderDashboard, renderMonthly, renderCards, renderGoals, updateCategoryChart, renderSectionChart } from './view.js';
import { confirmUnmaskedExport, formatBRL, isPrivacyMode } from './privacy.js';

export let viewState = { filter: 'all', sortCol: 'date', sortAsc: true };

// --- NAVEGAÇÃO ---
export function switchView(viewId) {
    document.querySelectorAll('.nav-item[data-view], .mobile-item[data-view]').forEach(item => {
        const active = item.dataset.view === viewId;
        item.classList.toggle('active', active);
        if (active) item.setAttribute('aria-current', 'page');
        else item.removeAttribute('aria-current');
    });

    document.querySelectorAll('.view-section').forEach(el => el.classList.remove('active'));
    document.getElementById(`view-${viewId}`).classList.add('active');

    const title = document.getElementById('page-title');
    const selector = document.getElementById('month-control');
    const yearBadge = document.getElementById('year-badge');
    const yearBadgeLabel = document.getElementById('year-badge-label');

    if (yearBadge) {
        if (viewId === 'dashboard') {
            yearBadge.style.display = 'flex';
            if (yearBadgeLabel) yearBadgeLabel.textContent = `Visualizando ${selectedYear}`;
        } else {
            yearBadge.style.display = 'none';
        }
    }

    if (viewId === 'monthly') {
        title.innerHTML = 'GESTÃO DE <span id="header-month-display">...</span>';
        selector.style.display = 'block';
        populateYearSelector();
        showViewContent("monthly");
    }
    else if (viewId === 'dashboard') {
        title.innerText = "VISÃO GERAL";
        selector.style.display = 'block';
        populateYearSelector();
        showViewContent("dashboard");
    }
    else if (viewId === 'cards') {
        title.innerText = "MEUS CARTÕES";
        selector.style.display = 'block';
        populateYearSelector();
        showViewContent("cards");
    }
    else {
        title.innerText = "METAS & SONHOS";
        selector.style.display = 'none';
        showViewContent("goals");
    }
}

export function handleMonthChange() {
    return refreshActiveViews();
}

export function changeInvoicePeriod(offset) {
    const select = document.getElementById('month-select');
    const currentMonth = MONTHS.indexOf(select.value);
    if (currentMonth < 0 || (offset !== -1 && offset !== 1)) return;
    const index = currentMonth + offset;
    const year = selectedYear + Math.floor(index / MONTHS.length);
    if (year < 1 || year > 9999) return;
    select.value = MONTHS[(index + MONTHS.length) % MONTHS.length];
    if (year !== selectedYear) {
        setSelectedYear(year);
        populateYearSelector();
    }
    return refreshActiveViews();
}

// --- SELETOR DE ANO ---
export function populateYearSelector() {
    const select = document.getElementById('year-select');
    if (!select) return;

    const years = getAvailableYears();
    const currentVal = select.value;
    select.innerHTML = '';

    years.forEach(y => {
        const opt = document.createElement('option');
        opt.value = y;
        opt.textContent = y;
        select.appendChild(opt);
    });

    select.value = selectedYear;
}

export function handleYearChange() {
    const select = document.getElementById('year-select');
    if (!select) return;

    const newYear = Number(select.value);
    setSelectedYear(newYear);

    const yearBadgeLabel = document.getElementById('year-badge-label');
    if (yearBadgeLabel) yearBadgeLabel.textContent = `Visualizando ${newYear}`;

    return refreshActiveViews();
}

// --- IMPORTAR / EXPORTAR ---
export function exportData() {
    if (!confirmUnmaskedExport('backup JSON')) return;
    const dataStr = JSON.stringify(db, null, 2);
    const blob = new Blob([dataStr], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sip_finance_cloud_backup.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
}

export function triggerImport() { document.getElementById('import-file').click(); }

export function handleImport(input) {
    const file = input.files[0];
    if (!file) return;
    if (!confirm("Isso substituirá seus dados NA NUVEM pelo arquivo. Continuar?")) {
        input.value = ''; return;
    }
    const reader = new FileReader();
    reader.onload = async function (e) {
        try {
            const parsed = JSON.parse(e.target.result);
            if (!parsed.months && !parsed.years) throw new Error("Arquivo inválido");

            if (parsed.months) {
                MONTHS.forEach(m => {
                    if (!parsed.months[m]) parsed.months[m] = { fixed: [], variable: [], income: [] };
                    else {
                        if (!parsed.months[m].fixed) parsed.months[m].fixed = [];
                        if (!parsed.months[m].variable) parsed.months[m].variable = [];
                        if (!parsed.months[m].income) parsed.months[m].income = [];
                    }
                });
            }
            if (!parsed.goals) parsed.goals = [];
            if (!parsed.cards) parsed.cards = [];

            const result = await saveChanges(() => setDb(parsed));
            if (!result) return;
            refreshActiveViews();
            alert(result.storage === 'memory'
                ? 'Dados importados na demonstração. Nenhuma alteração foi salva na nuvem.'
                : 'Dados importados e salvos na nuvem com sucesso!');
        } catch (err) {
            alert("Erro ao ler o arquivo: " + err.message);
        }
        finally { input.value = ''; }
    };
    reader.readAsText(file);
}

// --- FILTROS E ORDENAÇÃO ---
export function applyFilter(cat) {
    viewState.filter = cat;
    renderMonthly({ viewState, updateCalculations });
    if (cat === 'all') document.getElementById('filter-category')?.focus();
}

export function applyFilterFixed(cat) {
    viewState.filterFixed = cat;
    renderMonthly({ viewState, updateCalculations });
    if (cat === 'all') document.getElementById('filter-category-fixed')?.focus();
}

export function applySort(col) {
    if (col === 'val' && isPrivacyMode) return;
    if (viewState.sortCol === col) viewState.sortAsc = !viewState.sortAsc;
    else { viewState.sortCol = col; viewState.sortAsc = true; }
    renderMonthly({ viewState, updateCalculations });
}

// --- ATUALIZAÇÃO SEGURA DE VIEWS ---
const renderViews = {
    dashboard: renderDashboard,
    monthly: () => renderMonthly({ viewState, updateCalculations }),
    cards: renderCards,
    goals: renderGoals,
};
const pendingViews = new Map();

function showViewContent(viewId) {
    const id = 'view-' + viewId;
    const container = document.getElementById(id);
    if (pendingViews.has(viewId)) return pendingViews.get(viewId);
    if (isTemplateLoaded(id)) {
        renderViews[viewId]();
        return;
    }

    const restoreFocus = container.contains?.(document.activeElement);
    container.innerHTML = '<div class="view-state" role="status" tabindex="-1">Carregando tela…</div>';
    if (restoreFocus) container.firstElementChild?.focus();
    const request = ensureViewTemplateLoaded(viewId).then(() => {
        if (!container.classList.contains('active')) return;
        renderViews[viewId]();
        if (restoreFocus) {
            container.setAttribute('tabindex', '-1');
            container.focus();
        }
    }, error => {
        console.error(error);
        container.innerHTML = '<div class="view-state"><h3 role="alert">Não foi possível carregar esta tela</h3><p>Confira a conexão e tente novamente.</p><button type="button" class="btn-cancel">Tentar novamente</button></div>';
        const retry = container.querySelector('button');
        retry.onclick = () => showViewContent(viewId);
        if (container.classList.contains('active')) retry.focus();
    }).finally(() => pendingViews.delete(viewId));
    pendingViews.set(viewId, request);
    return request;
}

export function refreshActiveViews({ maskOtherViews = false } = {}) {
    const viewId = Object.keys(renderViews).find(id =>
        document.getElementById('view-' + id).classList.contains('active'));
    if (maskOtherViews) {
        Object.entries(renderViews).forEach(([id, render]) => {
            if (id !== viewId && isTemplateLoaded(`view-${id}`)) render();
        });
    }
    if (viewId) return showViewContent(viewId);
}

// --- CÁLCULOS E GRÁFICOS MINI ---
export function updateCalculations() {
    const currentMonthName = document.getElementById('month-select')?.value;
    if (!currentMonthName || !MONTHS.includes(currentMonthName)) return;
    const currentIndex = MONTHS.indexOf(currentMonthName);

    if (!document.getElementById('m-prev-balance')) return;

    const currentData = getMonths()[currentMonthName];
    const totals = monthlySummary(db, selectedYear, currentIndex);
    const previousBalanceReal = totals.previousBalance;
    const currentInc = totals.income;
    const currentExpPaid = totals.cashExpenses;
    const totalBalanceReal = totals.balance;
    const totalBalanceCommitted = totals.projectedBalance;
    document.getElementById('m-prev-balance').innerText = formatBRL(previousBalanceReal);
    document.getElementById('m-balance').innerText = formatBRL(totalBalanceReal);

    const elCommitted = document.getElementById('m-committed-balance');
    if (elCommitted) {
        elCommitted.innerText = formatBRL(totalBalanceCommitted);
        elCommitted.style.color = !isPrivacyMode && totalBalanceCommitted < 0 ? 'var(--danger)' : 'var(--primary)';
    }

    document.getElementById('m-inc').innerText = formatBRL(currentInc);
    document.getElementById('m-exp').innerText = formatBRL(currentExpPaid);

    updateCategoryChart(currentData);
}

// --- MENU MOBILE ---
export function toggleMobileMenu() {
    const menu = document.getElementById('mobile-menu-overlay');
    if (menu.classList.contains('open')) closeMobileMenu();
    else {
        document.getElementById('mobile-menu-toggle').setAttribute('aria-expanded', 'true');
        openDialog(menu, document.getElementById('mobile-menu-title'), closeMobileMenu);
    }
}
export function closeMobileMenu() { 
    document.getElementById('mobile-menu-toggle').setAttribute('aria-expanded', 'false');
    closeDialog(document.getElementById('mobile-menu-overlay'));
}

// --- LÓGICA DE UI (EXPANDIR/MINIMIZAR) ---
export function toggleSectionBody(type, btn) {
    const body = document.getElementById(`body-${type}`);
    const icon = document.getElementById(`icon-${type}`);

    if (body.classList.contains('open')) {
        body.classList.remove('open');
        icon.className = 'fas fa-chevron-down';
        btn.classList.remove('active');

        const chartArea = document.getElementById(`chart-area-${type}`);
        if (chartArea) {
            chartArea.classList.remove('show');
        }

        const chartBtn = document.querySelector(`#header-${type} .btn-small-action[onclick*="toggleSectionChart"]`);
        if (chartBtn) {
            chartBtn.classList.remove('active');
            chartBtn.setAttribute('aria-expanded', 'false');
        }
    } else {
        body.classList.add('open');
        icon.className = 'fas fa-chevron-up';
        btn.classList.add('active');
    }
    const expanded = body.classList.contains('open');
    body.inert = !expanded;
    btn.setAttribute('aria-expanded', String(expanded));
}

export function toggleSectionChart(type, btn) {
    const chartArea = document.getElementById(`chart-area-${type}`);
    const body = document.getElementById(`body-${type}`);
    const iconBtn = document.querySelector(`#header-${type} .btn-small-action:last-child`);

    if (chartArea.classList.contains('show')) {
        chartArea.classList.remove('show');
        btn.classList.remove('active');
    } else {
        if (!body.classList.contains('open')) {
            toggleSectionBody(type, iconBtn);
        }
        chartArea.classList.add('show');
        btn.classList.add('active');
        renderSectionChart(type);
    }
    btn.setAttribute('aria-expanded', String(chartArea.classList.contains('show')));
}

// --- CONTROLE DA LEGENDA CUSTOMIZADA ---
export function toggleDataset(index) {
    if (!window.mainChartInst) return;

    const chart = window.mainChartInst;
    const meta = chart.getDatasetMeta(index);

    meta.hidden = meta.hidden === null ? !chart.data.datasets[index].hidden : null;
    chart.update();

    const items = document.querySelectorAll('.custom-legend-item');
    if (items[index]) {
        items[index].classList.toggle('hidden');
        items[index].setAttribute('aria-pressed', String(!items[index].classList.contains('hidden')));
    }
}
