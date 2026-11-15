// cards-controller.js — Lógica de Cartões de Crédito e Faturas

import { db, selectedYear, MONTHS, ensureYearExists } from './model.js';
import { saveChanges } from './save-controller.js';
import { formatForInput, parseCurrency, formatBRL } from './view.js';
import { cardInvoiceBalance } from './finance.js';
import { isCalendarDay } from './due-dates.js';

// Como o script principal (script.js) importa este módulo, e este módulo precisa de funções do script principal (refreshActiveViews),
// usamos o objeto global window ou importamos via hook. Por simplicidade, assumimos que refreshActiveViews está no window.
// Assim evitamos dependências circulares estritas na fase de transição.

let currentCardId = null;
let selectedCardColor = '#111';

export function openCardModal(id = null) {
    currentCardId = id;
    const modal = document.getElementById('card-modal-overlay');
    document.getElementById('card-name').value = '';
    document.getElementById('card-limit').value = '';
    document.getElementById('card-closing').value = '';
    document.getElementById('card-due-day').value = '';
    selectCardColor('#111');
    
    if (id) {
        const card = db.cards.find(c => c.id === id);
        if (card) {
            document.getElementById('card-name').value = card.name;
            document.getElementById('card-limit').value = formatForInput(card.limit);
            document.getElementById('card-closing').value = card.closing;
            document.getElementById('card-due-day').value = card.dueDay ?? '';
            let colorBtn = document.querySelector(`.color-opt[style*="${card.color}"]`);
            if (!colorBtn) { 
                colorBtn = document.getElementById('custom-picker-btn'); 
                colorBtn.querySelector('input').value = card.color; 
            }
            selectCardColor(card.color, colorBtn);
        }
    }
    
    modal.classList.add('open');
}

export function closeCardModal() { 
    document.getElementById('card-modal-overlay').classList.remove('open'); 
}

export function selectCardColor(c, el) {
    selectedCardColor = c;
    document.querySelectorAll('.color-opt').forEach(el => { 
        el.style.border = '2px solid transparent'; 
        el.style.transform = 'scale(1)'; 
    });
    document.querySelectorAll('.color-picker-wrapper').forEach(el => { 
        el.style.border = '2px solid transparent'; 
        el.style.transform = 'scale(1)'; 
    });
    if (el) { 
        el.style.border = '2px solid white'; 
        el.style.transform = 'scale(1.1)'; 
    }
}

export async function saveCardForm() {
    const name = document.getElementById('card-name').value.trim();
    const limit = parseCurrency(document.getElementById('card-limit').value);
    const closingInput = document.getElementById('card-closing');
    const dueInput = document.getElementById('card-due-day');
    const closing = closingInput.value || 31;
    const dueDay = dueInput.value;
    
    if (!name) {
        alert("O nome do cartão é obrigatório.");
        return;
    }
    
    for (const [input, value, label] of [[closingInput, closing, 'fechamento'], [dueInput, dueDay, 'vencimento']]) {
        if (input.validity?.badInput || (value && !isCalendarDay(value))) {
            alert(`Informe um dia de ${label} entre 1 e 31.`);
            input.focus();
            return;
        }
    }
    if (!Number.isFinite(limit) || limit < 0) {
        alert('Informe um limite válido.');
        return;
    }
    const cardData = { name, limit, closing, color: selectedCardColor, ...(dueDay ? { dueDay: Number(dueDay) } : {}) };
    
    const result = await saveChanges(() => {
        if (currentCardId) {
            const idx = db.cards.findIndex(c => c.id === currentCardId);
            if (idx > -1) {
                db.cards[idx] = { ...db.cards[idx], ...cardData };
                if (!dueDay) delete db.cards[idx].dueDay;
            }
        } else {
            db.cards.push({ id: 'card_' + Date.now(), ...cardData });
        }

    });
    if (!result) return;
    closeCardModal();
    if (typeof window.refreshActiveViews === 'function') window.refreshActiveViews();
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

export async function payInvoiceForPeriod(cardId, year, monthIndex) {
    const card = db.cards.find(item => item.id === cardId);
    if (!card || !MONTHS[monthIndex]) return;
    const amount = cardInvoiceBalance(db, card, year, monthIndex).total;
    if (amount <= 0) { alert('Esta fatura não tem saldo pendente.'); return; }
    if (confirm(`Pagar fatura de ${formatBRL(amount)}?`)) {
        const date = `${year}-${String(monthIndex + 1).padStart(2, '0')}-01`;
        // Preserva o lançamento no período da fatura, inclusive na virada de ano.
        const result = await saveChanges(() => {
            ensureYearExists(year);
            db.years[year].months[MONTHS[monthIndex]].variable.push({
                id: Date.now() + Math.random(),
                desc: `Pagamento Fatura ${card.name}`,
                val: amount, date,
                cat: 'Cartão de Crédito',
                method: 'debit',
                invoicePayment: { cardId, year, month: monthIndex },
            });
        });
        if (!result) return;
        if (typeof window.refreshActiveViews === 'function') window.refreshActiveViews();
    }
}
