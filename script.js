// @ts-nocheck
import {
    DB_KEY,
    MONTHS,
    db,
    setDb,
    selectedYear,
    setSelectedYear,
    getMonths,
    getAvailableYears,
    getAccumulatedBalanceUpToYear,
    ensureYearExists,
    currentUser,
    startAuthObserver,
    loginGoogle,
    logoutGoogle,
    loadDataCloud,
    saveData,
    resetSystem,
    setModelHooks,
} from './js/model.js';

import {
    setupUI,
    ensureInitialTemplatesLoaded,
    ensureViewTemplateLoaded,
    renderDashboard,
    renderMonthly,
    renderTableRows,
    renderCards,
    renderGoals,
    renderCategoryChips,
    renderSectionChart,
    updateCategoryChart,
    showToast,
    formatBRL,
    maskCurrency,
    formatForInput,
    parseCurrency,
    updateSortIcons,
    scrollToAndHighlight,
    escapeHTML,
    togglePrivacyMode,
    setPrivacyBypass
} from './js/view.js';

import { generatePDF } from './js/pdf-generator.js';
import { openSearchModal, closeSearchModal, performGlobalSearch } from './js/search.js';
import { openCardModal, closeCardModal, selectCardColor, saveCardForm, deleteCard, payInvoice } from './js/cards-controller.js';
import { openGoalModal, closeGoalModal, selectIcon, saveGoalForm, deleteGoal } from './js/goals-controller.js';
import { openTransactionModal, closeTransactionModal, saveTransactionForm, toggleMethodStyle, toggleAllMonths, delRow, toggleStatus } from './js/transactions.js';

// Permite que o Model acione feedback/cálculos sem importar a View/Controller
setModelHooks({ showToast, updateCalculations });

// Estado Visual (Filtros e Ordenação)
let viewState = { filter: 'all', sortCol: 'date', sortAsc: true };

// Variáveis Globais de Controle (movidas para seus respectivos controladores)

// --- INICIALIZAÇÃO (LOGIN CHECK) ---
// Substituímos o window.onload antigo por este que espera o Login
window.onload = function () {
    // Garante templates básicos (modais + dashboard) antes de qualquer render/login UI
    ensureInitialTemplatesLoaded().then(() => {
        const statusText = document.getElementById('login-status');
        if (statusText) statusText.innerText = "Conectando ao servidor...";

        // Ouve se o usuário entrou ou saiu (observer vive no Model; UI continua aqui)
        startAuthObserver(async (user) => {
            const loginScreen = document.getElementById('login-screen'); // Pega o elemento

            if (user) {
                // USUÁRIO LOGADO
                if (loginScreen) loginScreen.style.display = 'none';
                console.log("Logado como:", user.email);

                // --- NOVO: PREENCHE O EMAIL NA TELA ---
                const sideInfo = document.getElementById('sidebar-user-info');
                if (sideInfo) {
                    sideInfo.style.display = 'flex'; // Usando flex para alinhar lado a lado
                    document.getElementById('sidebar-user-name').innerText = user.displayName || 'Usuário';
                    document.getElementById('sidebar-user-email').innerText = user.email;
                    document.getElementById('sidebar-user-avatar').src = user.photoURL || 'https://via.placeholder.com/150';
                }

                const mobInfo = document.getElementById('mobile-user-info');
                if (mobInfo) {
                    mobInfo.style.display = 'flex';
                    document.getElementById('mobile-user-name').innerText = user.displayName || 'Usuário';
                    document.getElementById('mobile-user-email').innerText = user.email;
                    document.getElementById('mobile-user-avatar').src = user.photoURL || 'https://via.placeholder.com/150';
                }

                await loadDataCloud();
                // setupUI agora é async: garante que o template está no DOM antes de renderizar
                await setupUI({ viewState, updateCalculations });
                populateYearSelector();
            } else {
                // USUÁRIO DESLOGADO
                if (loginScreen) loginScreen.style.display = 'flex';

                const statusText = document.getElementById('login-status');
                if (statusText) statusText.innerText = "";
            }
        });
    }).catch((e) => {
        console.error('Erro ao carregar templates iniciais:', e);
    });
};

// --- NAVEGAÇÃO ---
function switchView(viewId, btn) {
    // 1. Atualiza Menu Lateral
    document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));
    document.querySelectorAll('.mobile-item').forEach(el => el.classList.remove('active'));

    if (btn) {
        btn.classList.add('active');
    } else {
        const sideBtn = document.querySelector(`.nav-item[onclick*="'${viewId}'"]`);
        if (sideBtn) sideBtn.classList.add('active');
    }

    // 2. Atualiza Seções
    document.querySelectorAll('.view-section').forEach(el => el.classList.remove('active'));
    document.getElementById(`view-${viewId}`).classList.add('active');

    // 3. Lógica de Título e controles de período
    const title = document.getElementById('page-title');
    const selector = document.getElementById('month-control');
    const yearBadge = document.getElementById('year-badge');
    const yearBadgeLabel = document.getElementById('year-badge-label');

    // Mostra/esconde o badge do ano no dashboard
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
        populateYearSelector(); // garante que o seletor de ano está sempre preenchido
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
        populateYearSelector(); // garante que o seletor de ano está sempre preenchido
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

function handleMonthChange() {
    if (document.getElementById('view-cards').classList.contains('active')) {
        ensureViewTemplateLoaded('cards').then(() => renderCards());
        return;
    }
    if (document.getElementById('view-monthly').classList.contains('active')) {
        ensureViewTemplateLoaded('monthly').then(() => renderMonthly({ viewState, updateCalculations }));
    }
}

// --- SELETOR DE ANO ---
function populateYearSelector() {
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

function handleYearChange() {
    const select = document.getElementById('year-select');
    if (!select) return;

    const newYear = Number(select.value);
    setSelectedYear(newYear);

    // Atualiza o badge do dashboard
    const yearBadgeLabel = document.getElementById('year-badge-label');
    if (yearBadgeLabel) yearBadgeLabel.textContent = `Visualizando ${newYear}`;

    // Reseta o seletor de mês: mês atual se for o ano corrente, janeiro caso contrário
    const monthSelect = document.getElementById('month-select');
    if (monthSelect) {
        const isCurrentYear = newYear === new Date().getFullYear();
        monthSelect.value = isCurrentYear ? MONTHS[new Date().getMonth()] : 'janeiro';
    }

    // Atualiza a view ativa
    if (document.getElementById('view-dashboard').classList.contains('active')) {
        ensureViewTemplateLoaded('dashboard').then(() => renderDashboard());
    } else if (document.getElementById('view-monthly').classList.contains('active')) {
        ensureViewTemplateLoaded('monthly').then(() => renderMonthly({ viewState, updateCalculations }));
    } else if (document.getElementById('view-cards').classList.contains('active')) {
        ensureViewTemplateLoaded('cards').then(() => renderCards());
    }
}

// --- IMPORTAR / EXPORTAR (ADAPTADO) ---
function exportData() {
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

function triggerImport() { document.getElementById('import-file').click(); }

function handleImport(input) {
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
                // Legado: Garante que todos os meses existam no formato antigo
                MONTHS.forEach(m => {
                    if (!parsed.months[m]) parsed.months[m] = { fixed: [], variable: [], income: [] };
                });
            }
            if (!parsed.goals) parsed.goals = [];
            if (!parsed.cards) parsed.cards = [];

            setDb(parsed); // Substitui o conteúdo sem reatribuir o binding do módulo
            await saveData(); // Salva na nuvem
            alert("Importação enviada para a nuvem!");
            location.reload();
        } catch (err) {
            console.error("Erro ao importar:", err);
            alert("Erro ao importar arquivo: " + err.message);
        }
    };
    reader.readAsText(file);
}

// --- FILTROS E ORDENAÇÃO ---
function applyFilter(cat) {
    viewState.filter = cat;
    const m = document.getElementById('month-select').value;
    renderTableRows(m, 'variable', viewState);
}
function applyFilterFixed(cat) {
    viewState.filterFixed = cat;
    const m = document.getElementById('month-select').value;
    renderTableRows(m, 'fixed', viewState);
}

function applySort(col) {
    if (viewState.sortCol === col) {
        viewState.sortAsc = !viewState.sortAsc;
    } else {
        viewState.sortCol = col;
        viewState.sortAsc = true;
    }
    updateSortIcons(col, viewState.sortAsc);
    const m = document.getElementById('month-select').value;
    renderTableRows(m, 'variable', viewState);
}


// --- MODAL // --- TRANSAÇÕES ---
// Funções extraídas para js/transactions.js

// --- NOVO: Atualizador Seguro de Views ---
function refreshActiveViews() {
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
function updateCalculations() {
    const currentMonthName = document.getElementById('month-select')?.value;
    // Guarda contra meses inválidos (ex: durante a inicialização antes do setupUI)
    if (!currentMonthName || !MONTHS.includes(currentMonthName)) return;
    const currentIndex = MONTHS.indexOf(currentMonthName);

    // Guarda crítico: se a tela mensal não estiver montada, não atualiza o DOM e não quebra a cadeia
    if (!document.getElementById('m-prev-balance')) return;

    // 0. Pega o saldo acumulado histórico de todos os anos anteriores ao selecionado
    let previousBalanceReal = getAccumulatedBalanceUpToYear(selectedYear);

    // 1. Calcula os meses anteriores do ANO ATUAL (apenas saldo REAL — baseado no que foi efetivamente pago)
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

    // 2. Calcula o mês atual
    const currentData = getMonths()[currentMonthName];
    const currentInc = currentData.income.reduce((a, b) => a + Number(b.val), 0);

    // Filtra gastos fixos pagos vs totais
    const currentFixedPaid = currentData.fixed.filter(x => x.paid).reduce((a, b) => a + Number(b.val), 0);
    const currentFixedTotal = currentData.fixed.reduce((a, b) => a + Number(b.val), 0);

    const currentVar = currentData.variable.reduce((a, b) => {
        if (!b.method || b.method === 'debit') return a + Number(b.val);
        return a;
    }, 0);

    const currentExpPaid = currentFixedPaid + currentVar;
    const currentExpCommitted = currentFixedTotal + currentVar;

    // 3. Resultados Finais
    // Saldo Real: baseado apenas no que foi efetivamente pago
    const totalBalanceReal = previousBalanceReal + currentInc - currentExpPaid;
    // Saldo Comprometido: saldo real anterior + projeção apenas do mês atual (fixos totais)
    const totalBalanceCommitted = previousBalanceReal + currentInc - currentExpCommitted;

    // 4. Atualiza a Tela Mensal
    document.getElementById('m-prev-balance').innerText = formatBRL(previousBalanceReal);
    document.getElementById('m-balance').innerText = formatBRL(totalBalanceReal);

    const elCommitted = document.getElementById('m-committed-balance');
    if (elCommitted) {
        elCommitted.innerText = formatBRL(totalBalanceCommitted);
        // Deixa vermelho se o comprometido ficar negativo, sênão fica dourado
        elCommitted.style.color = totalBalanceCommitted < 0 ? 'var(--danger)' : 'var(--primary)';
    }

    document.getElementById('m-inc').innerText = formatBRL(currentInc);
    // A despesa no canto superior direito mostra apenas o que JÁ FOI DEBITADO
    document.getElementById('m-exp').innerText = formatBRL(currentExpPaid);

    updateCategoryChart(currentData);
}

// Funções de Metas (Goals) extraídas para js/goals-controller.js

// --- MENU MOBILE ---
function toggleMobileMenu() {
    const menu = document.getElementById('mobile-menu-overlay');
    if (menu.classList.contains('open')) closeMobileMenu();
    else menu.classList.add('open');
}
function closeMobileMenu() { document.getElementById('mobile-menu-overlay').classList.remove('open'); }

// --- LÓGICA DE UI (EXPANDIR/MINIMIZAR) ---

function toggleSectionBody(type, btn) {
    const body = document.getElementById(`body-${type}`);
    const icon = document.getElementById(`icon-${type}`);

    // Toggle da classe 'open'
    if (body.classList.contains('open')) {
        body.classList.remove('open');
        icon.className = 'fas fa-chevron-down'; // Ícone aponta pra baixo (fechado)
        btn.classList.remove('active');

        const chartArea = document.getElementById(`chart-area-${type}`);
        if (chartArea) {
            chartArea.classList.remove('show');
        }

        const chartBtn = document.querySelector(`#header-${type} .btn-small-action[onclick*="toggleSectionChart"]`);
        // 3. DESLIGAR O BOTÃO NA FORÇA
        if (chartBtn) {
            chartBtn.classList.remove('active');
        }


    } else {
        body.classList.add('open');
        icon.className = 'fas fa-chevron-up'; // Ícone aponta pra cima (aberto)
        btn.classList.add('active');
    }
}

function toggleSectionChart(type, btn) {
    const chartArea = document.getElementById(`chart-area-${type}`);
    const body = document.getElementById(`body-${type}`);
    const iconBtn = document.querySelector(`#header-${type} .btn-small-action:last-child`); // Botão da seta

    // 1. Lógica de Abrir/Fechar
    if (chartArea.classList.contains('show')) {
        chartArea.classList.remove('show');
        btn.classList.remove('active');
    } else {
        // Se a tabela estiver fechada, abre ela primeiro
        if (!body.classList.contains('open')) {
            toggleSectionBody(type, iconBtn);
        }

        chartArea.classList.add('show');
        btn.classList.add('active');

        // 2. Desenha o gráfico imediatamente
        renderSectionChart(type);
    }
}

// generatePDF() foi extraído para js/pdf-generator.js

// ==========================================
// BUSCA GLOBAL (LUPA)
// ==========================================

// openSearchModal(), closeSearchModal() e performGlobalSearch() extraídos para js/search.js
window.openSearchModal = openSearchModal;
window.closeSearchModal = closeSearchModal;
window.performGlobalSearch = performGlobalSearch;

// Expõe as funções para o HTML (Como agora script.js é módulo ES6)
window.loginGoogle = loginGoogle;
window.logoutGoogle = logoutGoogle;
window.resetSystem = resetSystem;

window.switchView = switchView;
window.handleMonthChange = handleMonthChange;
window.handleYearChange = handleYearChange;
window.populateYearSelector = populateYearSelector;

window.exportData = exportData;
window.triggerImport = triggerImport;
window.handleImport = handleImport;

window.applyFilter = applyFilter;
window.applyFilterFixed = applyFilterFixed;
window.applySort = applySort;

window.openTransactionModal = openTransactionModal;
window.closeTransactionModal = closeTransactionModal;
window.saveTransactionForm = saveTransactionForm;
window.delRow = delRow;
window.toggleStatus = toggleStatus;
window.togglePrivacyMode = togglePrivacyMode;
window.refreshActiveViews = refreshActiveViews;
window.toggleAllMonths = toggleAllMonths;
window.toggleMethodStyle = toggleMethodStyle;

window.toggleMobileMenu = toggleMobileMenu;
window.closeMobileMenu = closeMobileMenu;

window.toggleSectionBody = toggleSectionBody;
window.toggleSectionChart = toggleSectionChart;

window.openGoalModal = openGoalModal;
window.closeGoalModal = closeGoalModal;
window.selectIcon = selectIcon;
window.saveGoalForm = saveGoalForm;
window.deleteGoal = deleteGoal;

window.openCardModal = openCardModal;
window.closeCardModal = closeCardModal;
window.selectCardColor = selectCardColor;
window.saveCardForm = saveCardForm;
window.deleteCard = deleteCard;
window.payInvoice = payInvoice;

window.maskCurrency = maskCurrency;

window.generatePDF = generatePDF;

window.openSearchModal = openSearchModal;
window.closeSearchModal = closeSearchModal;
window.performGlobalSearch = performGlobalSearch;

// --- CONTROLE DA LEGENDA CUSTOMIZADA ---
window.toggleDataset = function (index) {
    if (!window.mainChartInst) return;

    const chart = window.mainChartInst;
    const meta = chart.getDatasetMeta(index);

    // Esconde ou mostra a barra no gráfico
    meta.hidden = meta.hidden === null ? !chart.data.datasets[index].hidden : null;
    chart.update();

    // Risca ou desrisca o botão no HTML
    const items = document.querySelectorAll('.custom-legend-item');
    if (items[index]) {
        items[index].classList.toggle('hidden');
    }
};