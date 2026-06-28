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
import { 
    viewState, switchView, handleMonthChange, populateYearSelector, handleYearChange,
    exportData, triggerImport, handleImport, applyFilter, applyFilterFixed, applySort,
    refreshActiveViews, updateCalculations, toggleMobileMenu, closeMobileMenu,
    toggleSectionBody, toggleSectionChart, toggleDataset
} from './js/navigation.js';

// Permite que o Model acione feedback sem importar View (exceto os hooks)
setModelHooks({ showToast, updateCalculations });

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

// --- EXPORTS PARA O HTML ---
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

window.toggleDataset = toggleDataset;