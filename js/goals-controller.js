// goals-controller.js — Lógica de Metas (Goals)

import { db } from './model.js';
import { saveChanges } from './save-controller.js';
import { formatForInput, parseCurrency } from './view.js';

let currentGoalId = null;
let selectedGoalIcon = 'fa-bullseye';

export function openGoalModal(id = null) {
    const modal = document.getElementById('goal-modal-overlay');
    document.getElementById('goal-name').value = '';
    document.getElementById('goal-target').value = '';
    document.getElementById('goal-current').value = '';
    document.getElementById('goal-date').value = '';
    selectedGoalIcon = 'fa-bullseye';
    
    document.querySelectorAll('#goal-modal-overlay .icon-option').forEach(e => e.classList.remove('active'));
    const firstIcon = document.querySelector('#goal-modal-overlay .icon-option');
    if (firstIcon) firstIcon.classList.add('active');
    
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
                document.querySelectorAll('#goal-modal-overlay .icon-option').forEach(e => {
                    e.classList.remove('active');
                    if (e.innerHTML.includes(g.icon)) e.classList.add('active');
                });
            }
        }
    } else { 
        document.getElementById('modal-title').innerText = "Nova Meta"; 
    }
    
    modal.classList.add('open');
}

export function closeGoalModal() { 
    document.getElementById('goal-modal-overlay').classList.remove('open'); 
}

export function selectIcon(el, icon) { 
    selectedGoalIcon = icon; 
    document.querySelectorAll('#goal-modal-overlay .icon-option').forEach(e => e.classList.remove('active')); 
    el.classList.add('active'); 
}

export async function saveGoalForm() {
    const name = document.getElementById('goal-name').value.trim();
    const target = parseCurrency(document.getElementById('goal-target').value);
    const current = parseCurrency(document.getElementById('goal-current').value);
    const date = document.getElementById('goal-date').value;
    
    if (!name || target <= 0) { 
        alert("Preencha corretamente o nome e o valor alvo da meta."); 
        return; 
    }
    
    const newGoal = { id: currentGoalId || Date.now(), name, target, current, date, icon: selectedGoalIcon };
    
    const result = await saveChanges(() => {
        if (currentGoalId) {
            const idx = db.goals.findIndex(g => g.id === currentGoalId);
            if (idx > -1) db.goals[idx] = newGoal;
        } else {
            db.goals.push(newGoal);
        }

    });
    if (!result) return;
    closeGoalModal();
    if (typeof window.refreshActiveViews === 'function') window.refreshActiveViews();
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
