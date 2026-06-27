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

// Permite que o Model acione feedback/cálculos sem importar a View/Controller
setModelHooks({ showToast, updateCalculations });

// Estado Visual (Filtros e Ordenação)
let viewState = { filter: 'all', sortCol: 'date', sortAsc: true };

// Variáveis Globais de Controle dos Modais
let currentTransId = null;
let currentTransType = null;
let currentCardId = null;
let currentGoalId = null;
let selectedGoalIcon = 'fa-bullseye';
let originalDesc = null;
let selectedCardColor = '#111';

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


// --- MODAL DE TRANSAÇÕES (Mantido COMPLETO) ---
function openTransactionModal(type, id = null) {
    const m = document.getElementById('month-select').value;
    const modal = document.getElementById('trans-modal-overlay');

    document.getElementById('trans-id').value = '';
    document.getElementById('trans-desc').value = '';
    document.getElementById('trans-val').value = '';
    document.getElementById('trans-cat').value = '';
    document.getElementById('trans-paid').checked = false;

    document.querySelectorAll('.month-check input').forEach(cb => { cb.checked = false; });

    const dateInput = document.getElementById('trans-date');
    const year = selectedYear;
    const monthIndex = MONTHS.indexOf(m);

    const pad = (n) => n < 10 ? '0' + n : n;
    const minDate = `${year}-${pad(monthIndex + 1)}-01`;
    const lastDayObj = new Date(year, monthIndex + 1, 0);
    const maxDate = lastDayObj.toISOString().split('T')[0];

    dateInput.min = minDate;
    dateInput.max = maxDate;

    const hoje = new Date().toISOString().split('T')[0];
    if (hoje >= minDate && hoje <= maxDate) {
        dateInput.value = hoje;
    } else {
        dateInput.value = minDate;
    }

    document.getElementById('field-date').style.display = (type === 'variable') ? 'block' : 'none';
    document.getElementById('field-cat').style.display = (type === 'variable' || type === 'fixed') ? 'block' : 'none';
    document.getElementById('field-method').style.display = (type === 'variable') ? 'block' : 'none';
    document.getElementById('field-paid').style.display = (type === 'fixed') ? 'block' : 'none';

    if (type === 'variable' || type === 'fixed') {
        const cardContainer = document.getElementById('card-options-container');
        if (cardContainer) {
            cardContainer.innerHTML = '';
            if (db.cards && db.cards.length > 0) {
                db.cards.forEach(card => {
                    const label = document.createElement('label');
                    label.className = 'method-opt';
                    label.innerHTML = `
                        <input type="radio" name="trans-method" value="${card.id}" onchange="toggleMethodStyle(this)">
                        <i class="fas fa-credit-card" style="color:${card.color}"></i> ${card.name}
                    `;
                    cardContainer.appendChild(label);
                });
            }
        }
        document.querySelectorAll('.method-opt').forEach(el => el.classList.remove('active'));
        const debitInput = document.querySelector('input[value="debit"]');
        if (debitInput) {
            debitInput.checked = true;
            debitInput.parentElement.classList.add('active');
        }
    }

    currentTransType = type;
    currentTransId = id;
    originalDesc = null;

    if (type === 'fixed') {
        document.getElementById('field-months').style.display = 'block';
        if (id) {
            const currentItem = getMonths()[m][type].find(x => x.id === id);
            if (currentItem) {
                originalDesc = currentItem.desc;
                MONTHS.forEach(month => {
                    const exists = getMonths()[month].fixed.some(x => x.desc === originalDesc);
                    if (exists) {
                        const checkbox = document.querySelector(`.month-check input[value="${month}"]`);
                        if (checkbox) checkbox.checked = true;
                    }
                });
            }
        } else {
            const checkbox = document.querySelector(`.month-check input[value="${m}"]`);
            if (checkbox) checkbox.checked = true;
        }
    } else {
        document.getElementById('field-months').style.display = 'none';
    }

    if (type === 'variable' || type === 'fixed') {
        // Tenta achar a categoria se estivermos editando um item existente
        const itemAtual = id ? getMonths()[m][type].find(x => x.id === id) : null;
        renderCategoryChips(itemAtual ? itemAtual.cat : null);
    }

    const titles = { fixed: 'Nova Despesa Fixa', variable: 'Novo Gasto Variável', income: 'Nova Entrada' };
    document.getElementById('trans-modal-title').innerText = id ? 'Editar Transação' : titles[type];

    const placeholders = { fixed: 'Ex: Conta de Luz', variable: 'Ex: Supermercado', income: 'Ex: Salário' };
    document.getElementById('trans-desc').placeholder = placeholders[type];

    if (id) {
        // Correção para achar ID também no Income
        const item = getMonths()[m][type].find(x => x.id === id);
        if (item) {
            document.getElementById('trans-desc').value = item.desc;
            document.getElementById('trans-val').value = formatForInput(item.val);

            if (type === 'variable') {
                if (item.date) dateInput.value = item.date;
                document.getElementById('trans-cat').value = item.cat;
                const methodToSelect = item.method || 'debit';
                const radioToCheck = document.querySelector(`input[name="trans-method"][value="${methodToSelect}"]`);
                if (radioToCheck) {
                    radioToCheck.checked = true;
                    document.querySelectorAll('.method-opt').forEach(el => el.classList.remove('active'));
                    radioToCheck.parentElement.classList.add('active');
                }
            }
            if (type === 'fixed') {
                document.getElementById('trans-paid').checked = item.paid;
            }
        }
    }
    modal.classList.add('open');
}

function toggleMethodStyle(radio) {
    document.querySelectorAll('.method-opt').forEach(el => el.classList.remove('active'));
    if (radio.checked) {
        radio.parentElement.classList.add('active');
    }
}
function closeTransactionModal() {
    document.getElementById('trans-modal-overlay').classList.remove('open');
}
function toggleAllMonths() {
    const checkboxes = document.querySelectorAll('.month-check input');
    const allChecked = Array.from(checkboxes).every(c => c.checked);
    checkboxes.forEach(c => c.checked = !allChecked);
}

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

function saveTransactionForm() {
    const currentMonth = document.getElementById('month-select').value;
    const type = currentTransType;
    const desc = document.getElementById('trans-desc').value;
    const val = parseCurrency(document.getElementById('trans-val').value);

    const methodInput = document.querySelector('input[name="trans-method"]:checked');
    const method = methodInput ? methodInput.value : 'debit';

    if (!desc || val <= 0) { alert('Preencha descrição e valor.'); return; }

    let targetHighlightId = currentTransId; // <-- NOVO: Guarda o ID para o scroll

    if (type === 'fixed') {
        const isPaidInput = document.getElementById('trans-paid').checked;

        MONTHS.forEach(m => {
            const isChecked = document.querySelector(`.month-check input[value="${m}"]`).checked;
            const list = getMonths()[m].fixed;
            let idx = -1;

            if (currentTransId && m === currentMonth) {
                idx = list.findIndex(x => x.id === currentTransId);
            } else if (originalDesc) {
                idx = list.findIndex(x => x.desc === originalDesc);
            }

            if (isChecked) {
                const catValue = (document.getElementById('trans-cat').value || 'CONTAS').toUpperCase().trim();
                const statusPago = (m === currentMonth) ? isPaidInput : false;

                if (idx > -1) {
                    list[idx].desc = desc;
                    list[idx].val = val;
                    list[idx].cat = catValue;
                    if (m === currentMonth) {
                        list[idx].paid = isPaidInput;
                        targetHighlightId = list[idx].id; // Atualiza ID se editou no mês atual
                    }
                } else {
                    const newId = Date.now() + Math.random();
                    if (m === currentMonth) targetHighlightId = newId; // Salva o ID se for no mês atual

                    list.push({ id: newId, desc: desc, val: val, cat: catValue, paid: statusPago });
                }
            }
        });
    }
    else if (type === 'variable') {
        if (currentTransId) {
            const idx = getMonths()[currentMonth][type].findIndex(x => x.id === currentTransId);
            if (idx > -1) {
                getMonths()[currentMonth][type][idx].desc = desc;
                getMonths()[currentMonth][type][idx].val = val;
                getMonths()[currentMonth][type][idx].date = document.getElementById('trans-date').value;
                getMonths()[currentMonth][type][idx].cat = (document.getElementById('trans-cat').value || 'GERAL').toUpperCase().trim();
                getMonths()[currentMonth][type][idx].method = method;
            }
        } else {
            targetHighlightId = Date.now() + Math.random();
            const newItem = {
                id: targetHighlightId,
                desc: desc,
                val: val,
                date: document.getElementById('trans-date').value,
                cat: (document.getElementById('trans-cat').value || 'GERAL').toUpperCase().trim(),
                method: method
            };
            getMonths()[currentMonth][type].push(newItem);
        }
    }
    else if (type === 'income') {
        if (currentTransId) {
            const idx = getMonths()[currentMonth].income.findIndex(x => x.id === currentTransId);
            if (idx > -1) {
                getMonths()[currentMonth].income[idx].desc = desc;
                getMonths()[currentMonth].income[idx].val = val;
            }
        } else {
            targetHighlightId = Date.now() + Math.random();
            getMonths()[currentMonth].income.push({
                id: targetHighlightId,
                desc: desc,
                val: val
            });
        }
    }

    saveData();
    refreshActiveViews();
    closeTransactionModal();

    // --- NOVO: Chama o scroll depois de fechar o modal ---
    if (targetHighlightId && document.getElementById('view-monthly').classList.contains('active')) {
        setTimeout(() => {
            scrollToAndHighlight(targetHighlightId, type, {
                ensureSectionOpen: (t) => {
                    const bodySection = document.getElementById(`body-${t}`);
                    const iconBtn = document.getElementById(`icon-${t}`);
                    if (bodySection && !bodySection.classList.contains('open') && iconBtn?.parentElement) {
                        toggleSectionBody(t, iconBtn.parentElement);
                    }
                }
            });
        }, 300); // 300ms dá tempo do modal sumir e o HTML atualizar na tela
    }
}

function delRow(month, type, idx) {
    if (confirm('Excluir item?')) {
        getMonths()[month][type].splice(idx, 1);
        saveData();
        refreshActiveViews();
    }
}

function toggleStatus(month, idx) {
    getMonths()[month].fixed[idx].paid = !getMonths()[month].fixed[idx].paid;
    saveData();
    refreshActiveViews();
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

function openGoalModal(id = null) {
    const modal = document.getElementById('goal-modal-overlay');
    document.getElementById('goal-name').value = '';
    document.getElementById('goal-target').value = '';
    document.getElementById('goal-current').value = '';
    document.getElementById('goal-date').value = '';
    selectedGoalIcon = 'fa-bullseye';
    document.querySelectorAll('.icon-option').forEach(e => e.classList.remove('active'));
    document.querySelectorAll('.icon-option')[0].classList.add('active');
    currentGoalId = id;
    if (id) {
        const g = db.goals.find(x => x.id === id);
        if (g) {
            document.getElementById('modal-title').innerText = "Editar Meta";
            document.getElementById('goal-name').value = g.name;
            document.getElementById('goal-target').value = formatForInput(g.target);
            document.getElementById('goal-current').value = formatForInput(g.current);
            document.getElementById('goal-date').value = g.date || '';
            if (g.icon) {
                selectedGoalIcon = g.icon;
                document.querySelectorAll('.icon-option').forEach(e => {
                    e.classList.remove('active');
                    if (e.innerHTML.includes(g.icon)) e.classList.add('active');
                });
            }
        }
    } else { document.getElementById('modal-title').innerText = "Nova Meta"; }
    modal.classList.add('open');
}
function closeGoalModal() { document.getElementById('goal-modal-overlay').classList.remove('open'); }
function selectIcon(el, icon) { selectedGoalIcon = icon; document.querySelectorAll('.icon-option').forEach(e => e.classList.remove('active')); el.classList.add('active'); }
function saveGoalForm() {
    const name = document.getElementById('goal-name').value;
    const target = parseCurrency(document.getElementById('goal-target').value);
    const current = parseCurrency(document.getElementById('goal-current').value);
    const date = document.getElementById('goal-date').value;
    if (!name || target <= 0) { alert("Preencha corretamente."); return; }
    const newGoal = { id: currentGoalId || Date.now(), name, target, current, date, icon: selectedGoalIcon };
    if (currentGoalId) { const idx = db.goals.findIndex(g => g.id === currentGoalId); if (idx > -1) db.goals[idx] = newGoal; }
    else db.goals.push(newGoal);
    saveData();
    refreshActiveViews();
    closeGoalModal();
}
function deleteGoal(id) { if (confirm("Excluir meta?")) { const idx = db.goals.findIndex(g => g.id === id); if (idx > -1) { db.goals.splice(idx, 1); saveData(); refreshActiveViews(); } } }

// --- MENU MOBILE ---
function toggleMobileMenu() {
    const menu = document.getElementById('mobile-menu-overlay');
    if (menu.classList.contains('open')) closeMobileMenu();
    else menu.classList.add('open');
}
function closeMobileMenu() { document.getElementById('mobile-menu-overlay').classList.remove('open'); }

// --- CARTÕES (Mantido com Lógica de Fatura Inteligente) ---
function openCardModal(id = null) {
    currentCardId = id;
    const modal = document.getElementById('card-modal-overlay');
    document.getElementById('card-name').value = '';
    document.getElementById('card-limit').value = '';
    document.getElementById('card-closing').value = '';
    selectCardColor('#111');
    if (id) {
        const card = db.cards.find(c => c.id === id);
        if (card) {
            document.getElementById('card-name').value = card.name;
            document.getElementById('card-limit').value = formatForInput(card.limit);
            document.getElementById('card-closing').value = card.closing;
            let colorBtn = document.querySelector(`.color-opt[style*="${card.color}"]`);
            if (!colorBtn) { colorBtn = document.getElementById('custom-picker-btn'); colorBtn.querySelector('input').value = card.color; }
            selectCardColor(card.color, colorBtn);
        }
    }
    modal.classList.add('open');
}
function closeCardModal() { document.getElementById('card-modal-overlay').classList.remove('open'); }
function selectCardColor(c, el) {
    selectedCardColor = c;
    document.querySelectorAll('.color-opt').forEach(el => { el.style.border = '2px solid transparent'; el.style.transform = 'scale(1)'; });
    document.querySelectorAll('.color-picker-wrapper').forEach(el => { el.style.border = '2px solid transparent'; el.style.transform = 'scale(1)'; });
    if (el) { el.style.border = '2px solid white'; el.style.transform = 'scale(1.1)'; }
}
function saveCardForm() {
    const name = document.getElementById('card-name').value;
    const limit = parseCurrency(document.getElementById('card-limit').value);
    const closing = document.getElementById('card-closing').value;
    if (!name) return alert("Nome obrigatório");
    const cardData = { name, limit, closing, color: selectedCardColor };
    if (currentCardId) { const idx = db.cards.findIndex(c => c.id === currentCardId); if (idx > -1) db.cards[idx] = { ...db.cards[idx], ...cardData }; }
    else { db.cards.push({ id: 'card_' + Date.now(), ...cardData }); }
    saveData();
    refreshActiveViews();
    closeCardModal();
}
function deleteCard(id) {
    if (confirm("Tem certeza que deseja excluir este cartão?")) {
        const idx = db.cards.findIndex(c => c.id === id);
        if (idx > -1) { db.cards.splice(idx, 1); saveData(); refreshActiveViews(); }
    }
}

function payInvoice(cardId, amount) {
    if (amount <= 0) return alert("Fatura zerada!");

    // Pega o mês que está na tela (ex: Fevereiro)
    const currentMonth = document.getElementById('month-select').value;

    if (confirm(`Deseja lançar um pagamento de ${formatBRL(amount)}? Isso vai descontar do seu saldo.`)) {

        // Encontra o nome do cartão para ficar bonito no extrato
        const cardObj = db.cards.find(c => c.id === cardId);
        const cardName = cardObj ? cardObj.name : 'Cartão';

        // Gera data baseada no ano/mês da view atual
        const monthIndex = MONTHS.indexOf(currentMonth);
        const pad = n => n.toString().padStart(2, '0');
        const dateStr = `${selectedYear}-${pad(monthIndex + 1)}-01`;

        // Cria o lançamento
        getMonths()[currentMonth].variable.push({
            id: Date.now(),
            desc: `Pagamento Fatura ${cardName}`,
            val: amount,
            date: dateStr,
            cat: 'Pagamentos',
            method: 'debit' // Sai do débito (dinheiro vivo)
        });
        saveData();
        refreshActiveViews(); // Atualiza a tela ativa de forma segura

        // Feedback visual
        alert("Pagamento lançado no fluxo de caixa!");
    }
}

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

// --- GERAÇÃO DE RELATÓRIO PDF CORPORATIVO (DESIGN PREMIUM) ---
function generatePDF() {
    const btn = document.getElementById('btn-export-pdf');
    const originalText = btn.innerHTML;
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Gerando Relatório...';
    btn.disabled = true;

    setPrivacyBypass(true); // Garante que o PDF sempre saia com os valores reais

    try {
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF();

        const currentMonth = document.getElementById('month-select').value;
        const mesCapitalizado = currentMonth === 'marco' ? 'Março' : currentMonth.charAt(0).toUpperCase() + currentMonth.slice(1);
        const data = getMonths()[currentMonth];

        // --- CÁLCULOS DO RESUMO (Com Histórico e Cartões) ---
        const currentIndex = MONTHS.indexOf(currentMonth);
        let previousBalanceReal = 0;

        // Meses anteriores: apenas saldo REAL (baseado no que foi efetivamente pago)
        for (let i = 0; i < currentIndex; i++) {
            const m = MONTHS[i];
            const d = getMonths()[m];
            const pastInc = d.income.reduce((a, b) => a + Number(b.val), 0);
            const pastFixedPaid = d.fixed.filter(x => x.paid).reduce((a, b) => a + Number(b.val), 0);
            const pastVar = d.variable.reduce((a, b) => (!b.method || b.method === 'debit') ? a + Number(b.val) : a, 0);

            previousBalanceReal += (pastInc - (pastFixedPaid + pastVar));
        }

        const currentInc = data.income.reduce((a, b) => a + Number(b.val), 0);
        const currentFixedPaid = data.fixed.filter(x => x.paid).reduce((a, b) => a + Number(b.val), 0);
        const currentFixedTotal = data.fixed.reduce((a, b) => a + Number(b.val), 0);
        const currentVar = data.variable.reduce((a, b) => (!b.method || b.method === 'debit') ? a + Number(b.val) : a, 0);

        const currentExpPaid = currentFixedPaid + currentVar;
        const currentExpCommitted = currentFixedTotal + currentVar;

        const balanceReal = previousBalanceReal + currentInc - currentExpPaid;

        // ==========================================
        // 🎨 INÍCIO DO DESIGN DO PDF
        // ==========================================

        // --- 1. CABEÇALHO ESCURO PREMIUM ---
        doc.setFillColor(15, 23, 42); // Fundo Slate 900 (Cor do App)
        doc.rect(0, 0, 210, 40, 'F'); // Barra superior de ponta a ponta

        // Nome do App (Dourado)
        doc.setFontSize(24);
        doc.setFont("helvetica", "bold");
        doc.setTextColor(251, 191, 36);
        doc.text("S.I.P Finance", 14, 20);

        // Subtítulo e Datas (Branco)
        doc.setFontSize(11);
        doc.setFont("helvetica", "normal");
        doc.setTextColor(255, 255, 255);
        doc.text(`Relatório de Gestão - ${mesCapitalizado}`, 14, 28);
        doc.text(`Emitido em: ${new Date().toLocaleDateString('pt-BR')}`, 14, 34);

        // --- 2. MINI-DASHBOARD (GRID DE RESUMO) ---
        // Transformamos o resumo de texto em uma tabela limpa e alinhada
        doc.autoTable({
            startY: 50,
            head: [['Saldo Anterior', 'Receitas', 'Despesas Pagas', 'Saldo em Caixa']],
            body: [[
                formatBRL(previousBalanceReal),
                formatBRL(currentInc),
                formatBRL(currentExpPaid),
                formatBRL(balanceReal)
            ]],
            theme: 'grid',
            headStyles: {
                fillColor: [241, 245, 249], // Fundo cinza bem clarinho
                textColor: [100, 116, 139], // Texto cinza chumbo
                halign: 'center',
                fontSize: 10,
                lineColor: [226, 232, 240], // Borda suave
                lineWidth: 0.1
            },
            bodyStyles: {
                halign: 'center',
                fontSize: 13,
                fontStyle: 'bold',
                textColor: [15, 23, 42],
                lineColor: [226, 232, 240],
                lineWidth: 0.1
            },
            columnStyles: {
                3: { textColor: balanceReal >= 0 ? [34, 197, 94] : [239, 68, 68] } // Colore o saldo final de verde ou vermelho
            },
            margin: { left: 14, right: 14 }
        });

        let currentY = doc.lastAutoTable.finalY + 6;

        // Aviso do saldo comprometido mais discreto embaixo do painel
        doc.setFontSize(10);
        doc.setFont("helvetica", "italic");
        doc.setTextColor(100, 116, 139);
        doc.text(`* Saldo Comprometido (Considerando contas pendentes do mês): ${formatBRL(previousBalanceReal + currentInc - currentExpCommitted)}`, 14, currentY);

        currentY += 15;

        // --- 3. DESIGN DAS TABELAS DE DADOS ---
        const tableOptions = {
            theme: 'plain', // Tira o estilo pesado padrão
            styles: {
                fontSize: 10,
                cellPadding: 4,
                lineColor: [226, 232, 240],
                lineWidth: { bottom: 0.5 } // Apenas uma linha fina separando as linhas
            },
            margin: { left: 14, right: 14 }
        };

        // TABELA 1: RECEITAS
        if (data.income.length > 0) {
            doc.autoTable({
                ...tableOptions,
                startY: currentY,
                head: [['RECEITAS / ENTRADAS', 'Valor']],
                body: data.income.map(item => [item.desc, formatBRL(item.val)]),
                headStyles: { fillColor: [255, 255, 255], textColor: [52, 211, 153], fontStyle: 'bold', fontSize: 11 }
            });
            currentY = doc.lastAutoTable.finalY + 10;
        }

        // TABELA 2: DESPESAS FIXAS
        if (data.fixed.length > 0) {
            doc.autoTable({
                ...tableOptions,
                startY: currentY,
                head: [['DESPESAS FIXAS', 'Categoria', 'Status', 'Valor']],
                body: data.fixed.map(item => [
                    item.desc,
                    item.cat || 'GERAL',
                    item.paid ? 'Pago' : 'Pendente',
                    formatBRL(item.val)
                ]),
                headStyles: { fillColor: [255, 255, 255], textColor: [15, 23, 42], fontStyle: 'bold', fontSize: 11 },
                columnStyles: { 2: { fontStyle: 'italic' } }
            });
            currentY = doc.lastAutoTable.finalY + 10;
        }

        // TABELA 3: GASTOS VARIÁVEIS
        if (data.variable.length > 0) {
            doc.autoTable({
                ...tableOptions,
                startY: currentY,
                head: [['GASTOS VARIÁVEIS', 'Data', 'Categoria', 'Valor']],
                body: data.variable.map(item => [
                    item.desc,
                    item.date ? new Date(item.date).toLocaleDateString('pt-BR', { timeZone: 'UTC' }) : '-',
                    item.cat || 'GERAL',
                    formatBRL(item.val)
                ]),
                headStyles: { fillColor: [255, 255, 255], textColor: [251, 191, 36], fontStyle: 'bold', fontSize: 11 }
            });
        }

        // --- RODAPÉ ---
        const pageCount = doc.internal.getNumberOfPages();
        for (let i = 1; i <= pageCount; i++) {
            doc.setPage(i);
            doc.setFontSize(9);
            doc.setTextColor(150);
            doc.text(`Página ${i} de ${pageCount} • Gerado por S.I.P Finance`, doc.internal.pageSize.getWidth() / 2, doc.internal.pageSize.getHeight() - 10, { align: 'center' });
        }

        // Salva
        doc.save(`Relatorio_Financeiro_${currentMonth}_${selectedYear}.pdf`);

        const t = document.getElementById('toast');
        if (t) {
            t.innerHTML = '<i class="fas fa-check-circle" style="color: var(--success);"></i> Relatório Gerado!';
            t.classList.add('show');
            setTimeout(() => t.classList.remove('show'), 2000);
        }

    } catch (error) {
        console.error("Erro ao gerar PDF:", error);
        alert("Ocorreu um erro ao montar o relatório.");
    } finally {
        setPrivacyBypass(false); // Restaura o modo de privacidade da tela
        btn.innerHTML = originalText;
        btn.disabled = false;
    }
}

// ==========================================
// BUSCA GLOBAL (LUPA)
// ==========================================

function openSearchModal() {
    document.getElementById('search-modal-overlay').classList.add('open');
    document.getElementById('global-search-input').value = '';

    // Reseta o estado visual
    document.getElementById('search-results-container').innerHTML = `
        <div style="text-align: center; color: var(--text-muted); padding: 30px 0; font-size: 0.95rem;">
            <i class="fas fa-keyboard" style="font-size: 2rem; margin-bottom: 10px; opacity: 0.5; display: block;"></i>
            Digite algo para pesquisar em todos os meses.
        </div>
    `;

    // Foca automaticamente no campo de texto para o usuário já sair digitando
    setTimeout(() => document.getElementById('global-search-input').focus(), 100);
}

function closeSearchModal() {
    document.getElementById('search-modal-overlay').classList.remove('open');
}

function performGlobalSearch() {
    const rawQuery = document.getElementById('global-search-input').value.toLowerCase().trim();
    const container = document.getElementById('search-results-container');

    // Só pesquisa se tiver pelo menos 2 letras
    if (rawQuery.length < 2) {
        container.innerHTML = '<div style="text-align: center; color: var(--text-muted); padding: 30px 0; font-size: 0.9rem;">Digite pelo menos 2 letras...</div>';
        return;
    }

    // --- A MÁGICA DOS ACENTOS ---
    // Função interna para remover acentos de qualquer texto
    const removeAcentos = (str) => {
        return str ? str.normalize('NFD').replace(/[\u0300-\u036f]/g, "") : "";
    };

    // Remove os acentos do que o utilizador digitou
    const query = removeAcentos(rawQuery);

    let results = [];

    // Vasculha todos os anos e meses do banco
    Object.keys(db.years).forEach(year => {
        const yearMonths = db.years[year].months;
        MONTHS.forEach(m => {
            const data = yearMonths[m];
            const monthName = `${m.charAt(0).toUpperCase() + m.slice(1)} ${year}`;

            // Procura nas Receitas
            data.income.forEach(item => {
                const desc = removeAcentos(item.desc.toLowerCase());
                if (desc.includes(query)) {
                    results.push({ month: monthName, type: 'Receita', desc: item.desc, cat: null, val: Number(item.val), color: 'var(--success)', isExpense: false });
                }
            });

            // Procura nas Fixas
            data.fixed.forEach(item => {
                const desc = removeAcentos(item.desc.toLowerCase());
                const cat = removeAcentos((item.cat || '').toLowerCase());
                if (desc.includes(query) || cat.includes(query)) {
                    results.push({ month: monthName, type: 'Fixa', desc: item.desc, cat: item.cat, val: Number(item.val), color: 'var(--danger)', isExpense: true });
                }
            });

            // Procura nas Variáveis
            data.variable.forEach(item => {
                const desc = removeAcentos(item.desc.toLowerCase());
                const cat = removeAcentos((item.cat || '').toLowerCase());
                if (desc.includes(query) || cat.includes(query)) {
                    const dateStr = item.date ? item.date.split('-').reverse().join('/') : '';
                    results.push({ month: monthName, type: 'Variável', desc: item.desc, cat: item.cat, val: Number(item.val), color: 'var(--danger)', date: dateStr, isExpense: true });
                }
            });
        });
    });

    // Se não achar nada
    if (results.length === 0) {
        container.innerHTML = `
            <div style="text-align: center; color: var(--text-muted); padding: 30px 0; font-size: 0.9rem;">
                <i class="fas fa-ghost" style="font-size: 2rem; margin-bottom: 10px; opacity: 0.5; display: block;"></i>
                Nenhum lançamento encontrado.
            </div>`;
        return;
    }

    // Desenha os resultados na tela
    container.innerHTML = '';
    let totalBusca = 0;

    results.forEach(res => {
        totalBusca += res.isExpense ? -Math.abs(res.val) : Math.abs(res.val);

        const catHtml = res.cat ? `<span style="font-size: 0.7rem; color: var(--text-muted); margin-left: 5px;"><i class="fas fa-tag"></i> ${res.cat}</span>` : '';
        const dateHtml = res.date ? `<span style="font-size: 0.7rem; color: var(--text-muted); margin-left: 5px;"><i class="fas fa-calendar-alt"></i> ${res.date}</span>` : '';
        const sign = res.isExpense ? '-' : '+';

        const html = `
            <div class="search-result-item">
                <div style="flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
                    <div style="font-weight: 600; font-size: 0.95rem; color: var(--text-main); margin-bottom: 4px;">
                        ${res.desc}
                    </div>
                    <div style="display: flex; align-items: center; gap: 5px; flex-wrap: wrap;">
                        <span class="search-tag" style="background: rgba(255,255,255,0.05); color: var(--text-main);">${res.month}</span>
                        <span class="search-tag" style="color: ${res.color}; border: 1px solid ${res.color};">${res.type}</span>
                        ${catHtml}
                        ${dateHtml}
                    </div>
                </div>
                <div style="font-weight: bold; color: ${res.color}; font-size: 1.05rem; margin-left: 10px; white-space: nowrap;">
                    ${sign} ${formatBRL(res.val)}
                </div>
            </div>
        `;
        container.insertAdjacentHTML('beforeend', html);
    });

    const colorTotal = totalBusca >= 0 ? 'var(--success)' : 'var(--danger)';
    container.insertAdjacentHTML('beforeend', `
        <div style="margin-top: 10px; padding-top: 15px; border-top: 1px solid rgba(255,255,255,0.1); text-align: right; font-size: 0.9rem; color: var(--text-muted);">
            Saldo desta pesquisa: <span style="color: ${colorTotal}; font-size: 1.1rem; font-weight: bold; margin-left: 5px;">${formatBRL(totalBusca)}</span>
        </div>
    `);
}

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