// goals-controller.js — Lógica de Metas (Goals)

import { db } from './model.js';
import { saveChanges } from './save-controller.js';
import { formatForInput, parseCurrency } from './view.js';
import { showEditPrivacyNotice } from './privacy.js';
import { openDialog, closeDialog, clearFormError, showFormError } from './modal.js';

let currentGoalId = null;
let selectedGoalIcon = 'fa-bullseye';

export function openGoalModal(id = null) {
    showEditPrivacyNotice('goal-privacy-note', id !== null);
    const modal = document.getElementById('goal-modal-overlay');
    clearFormError(modal);
    document.getElementById('goal-name').value = '';
    document.getElementById('goal-target').value = '';
    document.getElementById('goal-current').value = '';
    document.getElementById('goal-date').value = '';
    selectedGoalIcon = 'fa-bullseye';
    
    const firstIcon = document.querySelector('#goal-modal-overlay .icon-option');
    if (firstIcon) selectIcon(firstIcon, selectedGoalIcon);
    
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
                const option = [...modal.querySelectorAll('.icon-option')].find(item => item.dataset.icon === g.icon);
                selectedGoalIcon = g.icon;
                if (option) selectIcon(option, g.icon);
            }
        }
    } else { 
        document.getElementById('modal-title').innerText = "Nova Meta"; 
    }
    
    const fields = modal.querySelector('.dialog-fields');
    if (fields) fields.scrollTop = 0;
    openDialog(modal, document.getElementById('modal-title'), closeGoalModal,
        () => document.getElementById('page-title'));
}

export function closeGoalModal() { 
    closeDialog(document.getElementById('goal-modal-overlay'));
}

export function selectIcon(el, icon) { 
    selectedGoalIcon = icon; 
    document.querySelectorAll('#goal-modal-overlay .icon-option').forEach(option => {
        option.classList.toggle('active', option === el);
        option.setAttribute('aria-pressed', String(option === el));
    });
}

export async function saveGoalForm() {
    const modal = document.getElementById('goal-modal-overlay');
    const nameInput = document.getElementById('goal-name');
    const targetInput = document.getElementById('goal-target');
    const name = nameInput.value.trim();
    const target = parseCurrency(targetInput.value);
    const current = parseCurrency(document.getElementById('goal-current').value);
    const date = document.getElementById('goal-date').value;
    
    clearFormError(modal);
    if (!name) return showFormError(modal, 'Informe o nome do objetivo.', nameInput);
    if (!Number.isFinite(target) || target <= 0) return showFormError(modal, 'Informe um valor alvo maior que zero.', targetInput);
    
    const newGoal = { id: currentGoalId || Date.now(), name, target, current, date, icon: selectedGoalIcon };
    
    const result = await saveChanges(() => {
        if (currentGoalId) {
            const idx = db.goals.findIndex(g => g.id === currentGoalId);
            if (idx > -1) db.goals[idx] = newGoal;
        } else {
            db.goals.push(newGoal);
        }

    }, { onError: message => showFormError(modal, message) });
    if (!result) return;
    if (typeof window.refreshActiveViews === 'function') window.refreshActiveViews();
    closeGoalModal();
}

export async function deleteGoal(id) { 
    if (confirm("Deseja realmente excluir esta meta?")) { 
        const idx = db.goals.findIndex(g => g.id === id); 
        if (idx > -1) { 
            const result = await saveChanges(() => db.goals.splice(idx, 1));
            if (!result) return;
            if (typeof window.refreshActiveViews === 'function') window.refreshActiveViews(); 
        } 
    } 
}
