// cards-controller.js — Lógica de Cartões de Crédito e Faturas

import { db, selectedYear, MONTHS, ensureYearExists, getSessionRevision } from './model.js';
import { saveChanges } from './save-controller.js';
import { formatForInput, parseCurrency } from './view.js';
import { formatBRL, showEditPrivacyNotice } from './privacy.js';
import { cardInvoiceBalance } from './finance.js';
import { selectInvoiceCard } from './invoice-view.js';
import { isCalendarDay } from './due-dates.js';
import { openDialog, closeDialog, clearFormError, showFormError } from './modal.js';

// Como o script principal (script.js) importa este módulo, e este módulo precisa de funções do script principal (refreshActiveViews),
// usamos o objeto global window ou importamos via hook. Por simplicidade, assumimos que refreshActiveViews está no window.
// Assim evitamos dependências circulares estritas na fase de transição.

let currentCardId = null;
let selectedCardColor = '#111';

export function openCardModal(id = null) {
    currentCardId = id;
    showEditPrivacyNotice('card-privacy-note', id !== null);
    const modal = document.getElementById('card-modal-overlay');
    modal.querySelectorAll('[data-card-field-help]').forEach(button => {
        const help = document.getElementById(button.getAttribute('aria-controls'));
        help.hidden = true;
        button.setAttribute('aria-expanded', 'false');
        button.onclick = () => {
            help.hidden = !help.hidden;
            button.setAttribute('aria-expanded', String(!help.hidden));
        };
    });
    document.getElementById('card-name').value = '';
    document.getElementById('card-limit').value = '';
    document.getElementById('card-closing').value = '';
    document.getElementById('card-due-day').value = '';
    clearFormError(modal);
    document.getElementById('card-dialog-title').textContent = id ? 'Editar cartão' : 'Novo cartão de crédito';
    selectCardColor('#111');
    
    if (id) {
        const card = db.cards.find(c => c.id === id);
        if (card) {
            document.getElementById('card-name').value = card.name;
            document.getElementById('card-limit').value = formatForInput(card.limit);
            document.getElementById('card-closing').value = card.closing;
            document.getElementById('card-due-day').value = card.dueDay ?? '';
            let colorBtn = [...document.querySelectorAll('.color-opt')].find(button => button.dataset.color === card.color);
            if (!colorBtn) { 
                colorBtn = document.getElementById('custom-picker-btn'); 
                colorBtn.querySelector('input').value = card.color; 
            }
            selectCardColor(card.color, colorBtn);
        }
    }
    
    const fields = modal.querySelector('.dialog-fields');
    if (fields) fields.scrollTop = 0;
    openDialog(modal, document.getElementById('card-dialog-title'), closeCardModal,
        () => document.getElementById('page-title'));
}

export function closeCardModal() { 
    closeDialog(document.getElementById('card-modal-overlay'));
}

export function selectCardColor(c, el) {
    selectedCardColor = c;
    el ||= document.querySelector(`.color-opt[data-color="${c}"]`);
    document.querySelectorAll('.color-opt').forEach(el => { 
        el.style.border = '2px solid transparent'; 
        el.style.transform = 'scale(1)'; 
        el.setAttribute('aria-pressed', 'false');
    });
    document.querySelectorAll('.color-picker-wrapper').forEach(el => { 
        el.style.border = '2px solid transparent'; 
        el.style.transform = 'scale(1)'; 
    });
    if (el) { 
        el.style.border = '2px solid white'; 
        el.style.transform = 'scale(1.1)'; 
        if (el.matches('button')) el.setAttribute('aria-pressed', 'true');
    }
}

export async function saveCardForm() {
    const modal = document.getElementById('card-modal-overlay');
    const nameInput = document.getElementById('card-name');
    const limitInput = document.getElementById('card-limit');
    const name = nameInput.value.trim();
    const limit = parseCurrency(limitInput.value);
    const closingInput = document.getElementById('card-closing');
    const dueInput = document.getElementById('card-due-day');
    const closing = closingInput.value || 31;
    const dueDay = dueInput.value;
    
    clearFormError(modal);
    if (!name) {
        showFormError(modal, 'Informe o nome do cartão.', nameInput);
        return;
    }
    
    for (const [input, value, label] of [[closingInput, closing, 'fechamento'], [dueInput, dueDay, 'vencimento']]) {
        if (input.validity?.badInput || (value && !isCalendarDay(value))) {
            showFormError(modal, `Informe um dia de ${label} entre 1 e 31.`, input);
            return;
        }
    }
    if (!Number.isFinite(limit) || limit < 0) {
        showFormError(modal, 'Informe um limite válido.', limitInput);
        return;
    }
    const cardData = { name, limit, closing, color: selectedCardColor, ...(dueDay ? { dueDay: Number(dueDay) } : {}) };
    const newCardId = currentCardId ? null : 'card_' + Date.now();
    
    const result = await saveChanges(() => {
        if (currentCardId) {
            const idx = db.cards.findIndex(c => c.id === currentCardId);
            if (idx > -1) {
                db.cards[idx] = { ...db.cards[idx], ...cardData };
                if (!dueDay) delete db.cards[idx].dueDay;
            }
        } else {
            db.cards.push({ id: newCardId, ...cardData });
        }

    }, { onError: message => showFormError(modal, message) });
    if (!result) return;
    if (newCardId) selectInvoiceCard(newCardId);
    if (typeof window.refreshActiveViews === 'function') window.refreshActiveViews();
    closeCardModal();
}

export async function deleteCard(id) {
    if (confirm("Excluir cartão? Isso não afeta as transações lançadas.")) {
        const idx = db.cards.findIndex(c => c.id === id);
        if (idx > -1) { 
            const result = await saveChanges(() => db.cards.splice(idx, 1));
            if (!result) return;
            if (typeof window.refreshActiveViews === 'function') window.refreshActiveViews(); 
        }
    }
}

export function payInvoice(cardId) {
    const monthIndex = MONTHS.indexOf(document.getElementById('month-select').value);
    return payInvoiceForPeriod(cardId, selectedYear, monthIndex);
}

export function payInvoiceForPeriod(cardId, year, monthIndex) {
    const card = db.cards.find(item => item.id === cardId);
    if (!card || !MONTHS[monthIndex]) return;
    let amount = cardInvoiceBalance(db, card, year, monthIndex).total;
    if (amount <= 0) { alert('Esta fatura não tem saldo pendente.'); return; }

    const dialog = document.getElementById('invoice-payment-overlay');
    if (dialog.classList.contains('open')) return;
    const form = dialog.querySelector('form');
    const options = form.querySelector('fieldset');
    const cancel = form.querySelector('[type="button"]');
    const submit = form.querySelector('[type="submit"]');
    const fromBalance = document.getElementById('invoice-payment-from-balance');
    const summary = document.getElementById('invoice-payment-summary');
    const title = document.getElementById('invoice-payment-title');
    const revision = getSessionRevision();
    const setSaving = saving => {
        options.disabled = cancel.disabled = submit.disabled = saving;
        submit.textContent = saving ? 'Registrando…' : 'Registrar pagamento';
    };
    const showAmount = currentCard => {
        summary.textContent = `${currentCard.name} · ${MONTHS[monthIndex].replace('marco', 'março')} de ${year} · ${formatBRL(amount)}`;
    };
    form.reset();
    clearFormError(form);
    setSaving(false);
    showAmount(card);

    const dismiss = () => { if (!submit.disabled) closeDialog(dialog); };
    cancel.onclick = dismiss;
    form.onsubmit = async event => {
        event.preventDefault();
        if (submit.disabled || revision !== getSessionRevision()) return;
        clearFormError(form);
        const currentCard = db.cards.find(item => item.id === cardId);
        const currentAmount = currentCard ? cardInvoiceBalance(db, currentCard, year, monthIndex).total : 0;
        if (currentAmount <= 0) {
            showFormError(form, 'Esta fatura não tem saldo pendente.');
            return;
        }
        if (currentAmount !== amount) {
            amount = currentAmount;
            showAmount(currentCard);
            showFormError(form, 'O valor da fatura mudou. Confira antes de registrar.');
            return;
        }

        const affectsBalance = fromBalance.checked;
        setSaving(true);
        title.focus({ preventScroll: true });
        try {
            const result = await saveChanges(() => {
                ensureYearExists(year);
                db.years[year].months[MONTHS[monthIndex]].variable.push({
                    id: Date.now() + Math.random(),
                    desc: `Pagamento Fatura ${currentCard.name}`,
                    val: amount,
                    date: `${year}-${String(monthIndex + 1).padStart(2, '0')}-01`,
                    cat: 'Cartão de Crédito',
                    method: 'debit',
                    invoicePayment: { cardId, year, month: monthIndex, ...(affectsBalance ? {} : { affectsBalance: false }) },
                });
            }, { onError: message => showFormError(form, message) });
            if (!result || revision !== getSessionRevision()) return;
            try { await window.refreshActiveViews?.(); }
            finally {
                if (revision === getSessionRevision()) closeDialog(dialog);
            }
        } finally {
            if (revision === getSessionRevision()) {
                setSaving(false);
                if (dialog.classList.contains('open')) submit.focus({ preventScroll: true });
            }
        }
    };
    openDialog(dialog, title, dismiss, () =>
        document.querySelector('.view-section.active :is(#invoice-title, #payment-agenda-toggle)') ||
        document.getElementById('page-title'));
}
