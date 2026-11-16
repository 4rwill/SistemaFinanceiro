// transactions.js — Lógica de Criação, Edição e Exclusão de Transações

import { db, selectedYear, MONTHS, getMonths } from './model.js';
import { saveChanges } from './save-controller.js';
import { requestDeletion } from './deletion-controller.js';
import { openDialog, closeDialog } from './modal.js';
import { showEditPrivacyNotice } from './privacy.js';
import { renderCategoryChips, formatForInput, parseCurrency, scrollToAndHighlight } from './view.js';
import { hasInstallmentPayments, hasSettledInstallmentCycle } from './finance.js';
import { installmentSchedule, INSTALLMENT_PAYMENT_LOCK, MAX_INSTALLMENTS } from './installments.js';
import { configureInstallmentForm, readInstallments, updateInstallmentForm, wantsInstallments } from './installment-form.js';
import {
    isTransactionSaving, resetTransactionFeedback, validateTransaction,
    beginTransactionSave, finishTransactionSave, showTransactionFeedback, showFieldErrors,
} from './transaction-form.js';

let currentTransId = null;
let currentTransType = null;
let originalDesc = null;
let typeTransition;

const isMobileTransaction = () => window.matchMedia?.('(max-width: 768px)')?.matches;

function fitTransactionModal() {
    const viewport = window.visualViewport;
    const modal = document.getElementById('trans-modal-overlay');
    if (!viewport || !modal?.classList.contains('open')) return;
    modal.style.setProperty('--transaction-viewport-top', `${viewport.offsetTop}px`);
    modal.style.setProperty('--transaction-viewport-height', `${viewport.height}px`);
    const keyboardOpen = isMobileTransaction() && viewport.scale === 1 &&
        document.documentElement.clientHeight - viewport.height > 120;
    modal.classList.toggle('keyboard-open', Boolean(keyboardOpen));
    const fields = document.getElementById('trans-fields');
    const active = document.activeElement;
    if (!keyboardOpen || !fields.contains(active) || !active.matches('input:not([type="hidden"]), select')) return;
    const { top, bottom } = active.getBoundingClientRect();
    const bounds = fields.getBoundingClientRect();
    if (bottom > bounds.bottom - 12) fields.scrollTop += bottom - bounds.bottom + 12;
    else if (top < bounds.top + 12) fields.scrollTop += top - bounds.top - 12;
}

window.visualViewport?.addEventListener('resize', fitTransactionModal);
window.visualViewport?.addEventListener('scroll', fitTransactionModal);

export function openTransactionModal(type, id = null) {
    if (isTransactionSaving()) return;
    const month = document.getElementById('month-select').value;
    const existing = type === 'variable' && id !== null ? getMonths()[month].variable.find(item => item.id === id) : null;
    if (hasInstallmentPayments(db, existing)) return alert(INSTALLMENT_PAYMENT_LOCK);
    if (installmentSchedule(existing).length && !db.cards.some(card => card.id === existing.method)) {
        return alert('O cartão desta compra foi excluído. As parcelas registradas estão preservadas.');
    }
    const modal = document.getElementById('trans-modal-overlay');
    typeTransition?.cancel();
    configureTransactionForm(type, id);
    const focus = document.getElementById(isMobileTransaction() ? 'trans-modal-title' : 'trans-desc');
    openDialog(modal, focus, closeTransactionModal, () =>
        document.getElementById(`row-${id}`)?.querySelector('[data-edit-transaction]') ||
        document.querySelector(`#header-${type} [aria-controls="body-${type}"]`) ||
        document.getElementById('page-title'));
    fitTransactionModal();
    document.getElementById('trans-fields').scrollTop = 0;
}

export function toggleTransactionCategory() {
    const button = document.getElementById('trans-category-toggle');
    button.setAttribute('aria-expanded', String(button.getAttribute('aria-expanded') !== 'true'));
}

function configureTransactionForm(type, id, preserveText = false) {
    resetTransactionFeedback();
    showEditPrivacyNotice('trans-privacy-note', id !== null);
    const m = document.getElementById('month-select').value;

    document.getElementById('trans-id').value = '';
    if (!preserveText) {
        document.getElementById('trans-desc').value = '';
        document.getElementById('trans-val').value = '';
    }
    document.getElementById('trans-cat').value = '';
    document.getElementById('trans-category-toggle').setAttribute('aria-expanded', String(id !== null));
    document.getElementById('trans-paid').checked = false;
    const dueDayInput = document.getElementById('trans-due-day');
    dueDayInput.value = '';
    document.getElementById('field-due-day').hidden = type !== 'fixed';

    document.querySelectorAll('.month-check input').forEach(cb => { cb.checked = false; });

    const dateInput = document.getElementById('trans-date');
    const year = selectedYear;
    const monthIndex = MONTHS.indexOf(m);

    const pad = (n) => n < 10 ? '0' + n : n;
    const minDate = `${year}-${pad(monthIndex + 1)}-01`;
    const lastDayObj = new Date(year, monthIndex + 1, 0);
    const maxDate = `${year}-${pad(monthIndex + 1)}-${pad(lastDayObj.getDate())}`;

    dateInput.min = minDate;
    dateInput.max = maxDate;

    const now = new Date();
    const hoje = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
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
    const typeSelect = document.getElementById('trans-kind');
    if (typeSelect) { typeSelect.value = type; typeSelect.disabled = id !== null; }
    const period = document.getElementById('trans-period');
    if (period) period.textContent = `Período: ${m === 'marco' ? 'março' : m} de ${year}`;
    const another = document.getElementById('trans-save-another');
    if (another) another.hidden = id !== null;

    const recurrence = document.getElementById('field-months');
    recurrence.style.display = type === 'fixed' ? 'block' : 'none';
    recurrence.open = false;
    if (type === 'fixed') {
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
        updateTransactionRecurrenceSummary();
        const checkedMonths = [...document.querySelectorAll('.month-check input')].filter(input => input.checked);
        recurrence.open = id !== null && (checkedMonths.length !== 1 || checkedMonths[0].value !== m);
    }

    if (type === 'variable' || type === 'fixed') {
        // Tenta achar a categoria se estivermos editando um item existente
        const itemAtual = id ? getMonths()[m][type].find(x => x.id === id) : null;
        renderCategoryChips(itemAtual ? itemAtual.cat : null);
    }

    const titles = { fixed: 'Nova Despesa Fixa', variable: 'Novo Gasto Variável', income: 'Nova Entrada' };
    document.getElementById('trans-modal-title').innerText = id ? 'Editar lançamento' :
        isMobileTransaction() ? 'Novo lançamento' : titles[type];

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
                dueDayInput.value = item.dueDay ?? '';
                document.getElementById('trans-paid').checked = item.paid;
                document.getElementById('trans-cat').value = item.cat || '';
            }
        }
    }
    configureInstallmentForm(type, type === 'variable' && id !== null ? getMonths()[m].variable.find(item => item.id === id) : null);
}

export function toggleMethodStyle(radio) {
    document.querySelectorAll('.method-opt').forEach(el => el.classList.remove('active'));
    if (radio.checked) {
        radio.parentElement.classList.add('active');
    }
    updateInstallmentForm();
}

export function closeTransactionModal() {
    if (isTransactionSaving()) return;
    typeTransition?.cancel();
    closeDialog(document.getElementById('trans-modal-overlay'));
}

export function toggleAllMonths() {
    const checkboxes = document.querySelectorAll('.month-check input');
    const allChecked = Array.from(checkboxes).every(c => c.checked);
    checkboxes.forEach(c => c.checked = !allChecked);
    updateTransactionRecurrenceSummary();
}

export function updateTransactionRecurrenceSummary() {
    const month = document.getElementById('month-select').value;
    const selected = [...document.querySelectorAll('.month-check input')].filter(input => input.checked);
    const summary = document.getElementById('trans-recurrence-summary');
    if (selected.length === 1 && selected[0].value === month) {
        summary.textContent = 'Somente neste mês';
    } else if (!selected.length) {
        summary.textContent = 'Nenhum mês selecionado';
    } else {
        summary.textContent = selected.length === 1 ? '1 mês selecionado' : `${selected.length} meses selecionados`;
    }
}

export function changeTransactionType(type) {
    if (isTransactionSaving() || currentTransId !== null || type === currentTransType) return;
    const form = document.getElementById('trans-fields').closest('form');
    const startHeight = form.getBoundingClientRect().height;
    typeTransition?.cancel();
    configureTransactionForm(type, null, true);
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !form.animate) return;

    const endHeight = form.getBoundingClientRect().height;
    if (Math.abs(endHeight - startHeight) > 1) {
        typeTransition = form.animate(
            [{ height: `${startHeight}px` }, { height: `${endHeight}px` }],
            { duration: 200, easing: 'ease-out' },
        );
    }
    const fields = form.querySelectorAll('#field-date, #field-method, #field-cat, #field-paid, #field-months, #field-due-day');
    for (const field of fields) {
        if (field.hidden || field.style.display === 'none') continue;
        field.animate(
            [{ opacity: 0.45, transform: 'translateY(3px)' }, { opacity: 1, transform: 'translateY(0)' }],
            { duration: 160, easing: 'ease-out' },
        );
    }
}

export async function saveTransactionForm(addAnother = false) {
    if (isTransactionSaving()) return;
    const currentMonth = document.getElementById('month-select').value;
    const type = currentTransType;
    const desc = document.getElementById('trans-desc').value.trim();
    const val = parseCurrency(document.getElementById('trans-val').value);

    const methodInput = document.querySelector('input[name="trans-method"]:checked');
    const method = methodInput ? methodInput.value : 'debit';
    const date = document.getElementById('trans-date').value;
    const dueDay = document.getElementById('trans-due-day').value;

    if (!validateTransaction({ description: desc, value: val, type, dueDay })) return;
    const existing = type === 'variable' && currentTransId !== null
        ? getMonths()[currentMonth].variable.find(item => item.id === currentTransId) : null;
    const wasInstallmentPurchase = installmentSchedule(existing).length > 0;
    const card = type === 'variable' ? db.cards.find(item => item.id === method) : null;
    const installments = readInstallments(card, val, date);
    if (wantsInstallments(card) && !installments) {
        const count = Number(document.getElementById('trans-installment-count').value);
        if (!Number.isInteger(count) || count < 2 || count > MAX_INSTALLMENTS) {
            return showFieldErrors([['trans-installment-count', `Informe uma quantidade inteira entre 2 e ${MAX_INSTALLMENTS}.`]]);
        }
        if (Math.round(val * 100) < count || !Number.isSafeInteger(Math.round(val * 100))) {
            return showFieldErrors([['trans-val', 'Informe um total válido de pelo menos R$ 0,01 por parcela.']]);
        }
        return showFieldErrors([['trans-installment-count', 'As parcelas precisam caber nos períodos disponíveis.']]);
    }
    if (hasInstallmentPayments(db, existing)) {
        showTransactionFeedback(INSTALLMENT_PAYMENT_LOCK, 'error');
        return;
    }
    if (installments && hasSettledInstallmentCycle(db, { method, date, val, installments }, card)) {
        showTransactionFeedback('Uma das parcelas cairia em uma fatura já quitada. Confira a data da compra e o cartão.', 'error');
        return;
    }
    if (type === 'fixed' && currentTransId === null &&
        ![...document.querySelectorAll('.month-check input')].some(input => input.checked)) {
        document.getElementById('field-months').open = true;
        showTransactionFeedback('Selecione ao menos um mês para cadastrar a despesa.', 'error');
        document.querySelector('#field-months summary')?.focus();
        return;
    }

    let targetHighlightId = currentTransId;
    const operation = beginTransactionSave();

    let result;
    try {
        result = await saveChanges(() => {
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
                            if (dueDay) list[idx].dueDay = Number(dueDay);
                            else delete list[idx].dueDay;
                            if (m === currentMonth) {
                                list[idx].paid = isPaidInput;
                                targetHighlightId = list[idx].id;
                            }
                        } else {
                            const newId = Date.now() + Math.random();
                            if (m === currentMonth) targetHighlightId = newId;

                            list.push({ id: newId, desc, val, cat: catValue, paid: statusPago,
                                ...(dueDay ? { dueDay: Number(dueDay) } : {}) });
                        }
                    } else {
                        if (idx > -1) list.splice(idx, 1);
                    }
                });
            }
            else if (type === 'variable') {
                if (currentTransId) {
                    const idx = getMonths()[currentMonth][type].findIndex(x => x.id === currentTransId);
                    if (idx > -1) {
                        getMonths()[currentMonth][type][idx].desc = desc;
                        getMonths()[currentMonth][type][idx].val = val;
                        getMonths()[currentMonth][type][idx].date = date;
                        getMonths()[currentMonth][type][idx].cat = (document.getElementById('trans-cat').value || 'GERAL').toUpperCase().trim();
                        getMonths()[currentMonth][type][idx].method = method;
                        if (installments) getMonths()[currentMonth][type][idx].installments = installments;
                        else if (wasInstallmentPurchase) delete getMonths()[currentMonth][type][idx].installments;
                    }
                } else {
                    targetHighlightId = Date.now() + Math.random();
                    const newItem = {
                        id: targetHighlightId,
                        desc: desc,
                        val: val,
                        date,
                        cat: (document.getElementById('trans-cat').value || 'GERAL').toUpperCase().trim(),
                        method,
                        ...(installments ? { installments } : {}),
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

        }, { onError: message => showTransactionFeedback(message, 'error') });
    } finally {
        if (!finishTransactionSave(operation)) result = null;
    }
    if (!result) return;
    if (addAnother && currentTransId === null) {
        if (typeof window.refreshActiveViews === 'function') window.refreshActiveViews();
        openTransactionModal(type);
        if (type === 'variable') {
            const dateInput = document.getElementById('trans-date');
            if (date >= dateInput.min && date <= dateInput.max) dateInput.value = date;
            const paymentInput = [...document.querySelectorAll('input[name="trans-method"]')]
                .find(input => input.value === method);
            if (paymentInput) {
                paymentInput.checked = true;
                toggleMethodStyle(paymentInput);
            }
        }
        showTransactionFeedback(result.storage === 'memory'
            ? 'Lançamento adicionado à demonstração. Preencha o próximo.'
            : 'Lançamento salvo. Preencha o próximo.', 'success');
        return;
    }
    showTransactionFeedback(result.storage === 'memory'
        ? 'Lançamento adicionado à demonstração. Nenhum dado foi salvo na nuvem.'
        : 'Lançamento salvo na nuvem.', 'success');
    if (typeof window.refreshActiveViews === 'function') window.refreshActiveViews();
    closeTransactionModal();

    if (targetHighlightId && document.getElementById('view-monthly').classList.contains('active')) {
        setTimeout(() => {
            scrollToAndHighlight(targetHighlightId, type, {
                ensureSectionOpen: (t) => {
                    const bodySection = document.getElementById(`body-${t}`);
                    const iconBtn = document.getElementById(`icon-${t}`);
                    if (bodySection && !bodySection.classList.contains('open') && iconBtn?.parentElement) {
                        if (typeof window.toggleSectionBody === 'function') {
                            window.toggleSectionBody(t, iconBtn.parentElement);
                        }
                    }
                }
            });
        }, 300);
    }
}

export async function delRow(month, type, idx) {
    requestDeletion(month, type, idx);
}

export async function toggleStatus(month, idx, button) {
    const rowId = button?.closest('tr')?.id;
    const result = await saveChanges(() => {
        getMonths()[month].fixed[idx].paid = !getMonths()[month].fixed[idx].paid;
    });
    if (!result) return;
    const restoreFocus = button && document.activeElement === button;
    if (typeof window.refreshActiveViews === 'function') window.refreshActiveViews();
    if (restoreFocus) document.getElementById(rowId)?.querySelector('button.status-badge')?.focus({ preventScroll: true });
}

export async function markFixedPaid(year, month, id) {
    const item = db.years?.[year]?.months?.[MONTHS[month]]?.fixed?.find(row => row.id === id);
    if (!item || item.paid) return;
    const result = await saveChanges(() => { item.paid = true; });
    if (result) window.refreshActiveViews?.();
}
