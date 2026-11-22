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
    setModelHooks,
    getSessionRevision,
    onSessionChange,
} from './js/model.js';
import { resetSystem } from './js/save-controller.js';
import { startOnboarding, setOnboardingVisible } from './js/onboarding.js';
import { changeTransactionType, toggleTransactionCategory } from './js/transactions.js';
window.changeTransactionType = changeTransactionType;
window.toggleTransactionCategory = toggleTransactionCategory;

import {
    setupUI,
    ensureViewTemplateLoaded,
    renderDashboard,
    renderMonthly,
    renderTableRows,
    renderCards,
    renderGoals,
    renderCategoryChips,
    renderSectionChart,
    updateCategoryChart,
    formatBRL,
    maskCurrency,
    formatForInput,
    parseCurrency,
    updateSortIcons,
    scrollToAndHighlight,
    escapeHTML,
    togglePrivacyMode,
    updatePrivacyControl,
    clearFinancialViews,
} from './js/view.js';
import { loadPrivacyPreference } from './js/privacy.js';

import { openSearchModal, closeSearchModal, performGlobalSearch, clearSearch } from './js/search.js';
import { openCardModal, closeCardModal, selectCardColor, saveCardForm, deleteCard, payInvoice, payInvoiceForPeriod } from './js/cards-controller.js';
import { openGoalModal, closeGoalModal, selectIcon, saveGoalForm, deleteGoal } from './js/goals-controller.js';
import { openTransactionModal, closeTransactionModal, saveTransactionForm, toggleAllMonths, updateTransactionRecurrenceSummary, delRow, toggleStatus, markFixedPaid } from './js/transactions.js';
import { 
    viewState, switchView, handleMonthChange, populateYearSelector, handleYearChange,
    exportData, triggerImport, handleImport, applyFilter, applyFilterFixed, applySort,
    refreshActiveViews, updateCalculations, toggleMobileMenu, closeMobileMenu,
    toggleSectionBody, toggleSectionChart, toggleDataset
} from './js/navigation.js';

// Permite que o Model acione feedback sem importar View (exceto os hooks)
setModelHooks({ updateCalculations });
onSessionChange(() => {
    loadPrivacyPreference();
    updatePrivacyControl();
    clearFinancialViews();
    clearSearch();
    document.querySelectorAll('#modal-root form').forEach(form => form.reset());
    Object.assign(viewState, { filter: 'all', filterFixed: 'all', sortCol: 'date', sortAsc: true });
});

export async function openApp(user, revision) {
    if (revision !== getSessionRevision()) return;

    for (const prefix of ['sidebar', 'mobile']) {
        const info = document.getElementById(`${prefix}-user-info`);
        if (info) info.style.display = 'flex';
        const name = document.getElementById(`${prefix}-user-name`);
        const email = document.getElementById(`${prefix}-user-email`);
        if (name) name.textContent = user.displayName || 'Usuário';
        if (email) email.textContent = user.email || '';
    }
    loadPrivacyPreference(`account:${user.uid}`);
    startOnboarding(user.uid);
    await setupUI({ viewState, updateCalculations });
    if (revision === getSessionRevision()) populateYearSelector();
}

export async function openDemo(revision) {
    if (revision !== getSessionRevision()) return;

    loadPrivacyPreference('demo');
    await setupUI({ viewState, updateCalculations });
    if (revision === getSessionRevision()) populateYearSelector();
}

// --- EXPORTS PARA O HTML ---
window.loginGoogle = loginGoogle;
window.logoutGoogle = logoutGoogle;
window.resetSystem = resetSystem;

window.switchView = switchView;
window.toggleFirstSteps = visible => {
    setOnboardingVisible(visible);
    renderDashboard();
    document.getElementById(visible ? 'first-steps-title' : 'first-steps-reopen')?.focus();
};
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
window.updateTransactionRecurrenceSummary = updateTransactionRecurrenceSummary;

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
window.payInvoiceForPeriod = payInvoiceForPeriod;
window.markFixedPaid = markFixedPaid;

window.maskCurrency = maskCurrency;
window.generatePDF = async () => {
    const revision = getSessionRevision();
    try {
        const { generatePDF } = await import('./js/pdf-generator.js');
        if (revision === getSessionRevision()) await generatePDF();
    } catch (error) {
        console.error('Erro ao carregar o gerador de PDF:', error);
        if (revision === getSessionRevision()) {
            alert('Não foi possível carregar o gerador de PDF. Recarregue a página e tente novamente.');
        }
    }
};

window.openSearchModal = openSearchModal;
window.closeSearchModal = closeSearchModal;
window.performGlobalSearch = performGlobalSearch;

window.toggleDataset = toggleDataset;
