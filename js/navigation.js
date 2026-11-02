// navigation.js — Lógica de Navegação, Filtros, Exportação/Importação e UI Toggles

import { db, setDb, selectedYear, MONTHS, getMonths, getAvailableYears, setSelectedYear, getAccumulatedBalanceUpToYear } from './model.js';
import { saveChanges } from './save-controller.js';
import { ensureViewTemplateLoaded, renderDashboard, renderMonthly, renderCards, renderGoals, formatBRL, updateCategoryChart, renderSectionChart } from './view.js';

export let viewState = { filter: 'all', sortCol: 'date', sortAsc: true };

// --- NAVEGAÇÃO ---
export function switchView(viewId, btn) {
    document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));
    document.querySelectorAll('.mobile-item').forEach(el => el.classList.remove('active'));

    if (btn) {
        btn.classList.add('active');
    } else {
        const sideBtn = document.querySelector(`.nav-item[onclick*="'${viewId}'"]`);
        if (sideBtn) sideBtn.classList.add('active');
    }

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
        ensureViewTemplateLoaded('monthly').then(() => {
            renderMonthly({ viewState, updateCalculations });
        });
    }
    else if (viewId === 'dashboard') {
        title.innerText = "VISÃO GERAL";
        selector.style.display = 'none';
        ensureViewTemplateLoaded('dashboard').then(() => {
            renderDashboard();
        });
    }
    else if (viewId === 'cards') {
        title.innerText = "MEUS CARTÕES";
        selector.style.display = 'block';
        populateYearSelector();
        ensureViewTemplateLoaded('cards').then(() => {
            renderCards();
        });
    }
    else {
        title.innerText = "METAS & SONHOS";
        selector.style.display = 'none';
        ensureViewTemplateLoaded('goals').then(() => {
            renderGoals();
        });
    }
}

export function handleMonthChange() {
    if (document.getElementById('view-cards').classList.contains('active')) {
        ensureViewTemplateLoaded('cards').then(() => renderCards());
        return;
    }
    if (document.getElementById('view-monthly').classList.contains('active')) {
        ensureViewTemplateLoaded('monthly').then(() => renderMonthly({ viewState, updateCalculations }));
    }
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

    const monthSelect = document.getElementById('month-select');
    if (monthSelect) {
        const isCurrentYear = newYear === new Date().getFullYear();
        monthSelect.value = isCurrentYear ? MONTHS[new Date().getMonth()] : 'janeiro';
    }

    if (document.getElementById('view-dashboard').classList.contains('active')) {
        ensureViewTemplateLoaded('dashboard').then(() => renderDashboard());
    } else if (document.getElementById('view-monthly').classList.contains('active')) {
        ensureViewTemplateLoaded('monthly').then(() => renderMonthly({ viewState, updateCalculations }));
    } else if (document.getElementById('view-cards').classList.contains('active')) {
        ensureViewTemplateLoaded('cards').then(() => renderCards());
    }
}

// --- IMPORTAR / EXPORTAR ---
export function exportData() {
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
    document.querySelectorAll('.filter-btn').forEach(btn => btn.classList.remove('active'));
    const btn = document.querySelector(`.filter-btn[onclick*="'${cat}'"]`);
    if (btn) btn.classList.add('active');
    renderMonthly({ viewState, updateCalculations });
}

export function applyFilterFixed(cat) {
    viewState.filterFixed = cat;
    document.querySelectorAll('.filter-btn-fixed').forEach(btn => btn.classList.remove('active'));
    const btn = document.querySelector(`.filter-btn-fixed[onclick*="'${cat}'"]`);
    if (btn) btn.classList.add('active');
    renderMonthly({ viewState, updateCalculations });
}

export function applySort(col) {
    if (viewState.sortCol === col) viewState.sortAsc = !viewState.sortAsc;
    else { viewState.sortCol = col; viewState.sortAsc = true; }
    renderMonthly({ viewState, updateCalculations });
}

// --- ATUALIZAÇÃO SEGURA DE VIEWS ---
export function refreshActiveViews() {
    if (document.getElementById('view-dashboard').classList.contains('active')) {
        renderDashboard();
    } else if (document.getElementById('view-monthly').classList.contains('active')) {
        renderMonthly({ viewState, updateCalculations });
    } else if (document.getElementById('view-cards').classList.contains('active')) {
        renderCards();
    } else if (document.getElementById('view-goals').classList.contains('active')) {
        renderGoals();
    }
}

// --- CÁLCULOS E GRÁFICOS MINI ---
export function updateCalculations() {
    const currentMonthName = document.getElementById('month-select')?.value;
    if (!currentMonthName || !MONTHS.includes(currentMonthName)) return;
    const currentIndex = MONTHS.indexOf(currentMonthName);

    if (!document.getElementById('m-prev-balance')) return;

    let previousBalanceReal = getAccumulatedBalanceUpToYear(selectedYear);

    for (let i = 0; i < currentIndex; i++) {
        const m = MONTHS[i];
        const d = getMonths()[m];

        const inc = d.income.reduce((a, b) => a + Number(b.val), 0);
        const fixedPaid = d.fixed.filter(x => x.paid).reduce((a, b) => a + Number(b.val), 0);

        const expVar = d.variable.reduce((a, b) => {
            if (!b.method || b.method === 'debit') return a + Number(b.val);
            return a;
        }, 0);

        previousBalanceReal += (inc - (fixedPaid + expVar));
    }

    const currentData = getMonths()[currentMonthName];
    const currentInc = currentData.income.reduce((a, b) => a + Number(b.val), 0);

    const currentFixedPaid = currentData.fixed.filter(x => x.paid).reduce((a, b) => a + Number(b.val), 0);
    const currentFixedTotal = currentData.fixed.reduce((a, b) => a + Number(b.val), 0);

    const currentVar = currentData.variable.reduce((a, b) => {
        if (!b.method || b.method === 'debit') return a + Number(b.val);
        return a;
    }, 0);

    const currentExpPaid = currentFixedPaid + currentVar;
    const currentExpCommitted = currentFixedTotal + currentVar;

    const totalBalanceReal = previousBalanceReal + currentInc - currentExpPaid;
    const totalBalanceCommitted = previousBalanceReal + currentInc - currentExpCommitted;

    document.getElementById('m-prev-balance').innerText = formatBRL(previousBalanceReal);
    document.getElementById('m-balance').innerText = formatBRL(totalBalanceReal);

    const elCommitted = document.getElementById('m-committed-balance');
    if (elCommitted) {
        elCommitted.innerText = formatBRL(totalBalanceCommitted);
        elCommitted.style.color = totalBalanceCommitted < 0 ? 'var(--danger)' : 'var(--primary)';
    }

    document.getElementById('m-inc').innerText = formatBRL(currentInc);
    document.getElementById('m-exp').innerText = formatBRL(currentExpPaid);

    updateCategoryChart(currentData);
}

// --- MENU MOBILE ---
export function toggleMobileMenu() {
    const menu = document.getElementById('mobile-menu-overlay');
    if (menu.classList.contains('open')) closeMobileMenu();
    else menu.classList.add('open');
}
export function closeMobileMenu() { 
    document.getElementById('mobile-menu-overlay').classList.remove('open'); 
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
        }
    } else {
        body.classList.add('open');
        icon.className = 'fas fa-chevron-up';
        btn.classList.add('active');
    }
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
    }
}
