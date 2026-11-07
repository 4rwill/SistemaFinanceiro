import { selectedYear, getSessionRevision, onSessionChange } from './model.js';
import { captureDeletion, deleteTransaction, restoreTransaction } from './deletion-service.js';

let confirmation = null, undo = null, busy = false, timer;
const el = id => document.getElementById(id);
const text = (id, value) => { const node = el(id); if (node) node.textContent = value; };
function refresh() { window.refreshActiveViews?.(); }
function focusBack(target) {
  const samePeriod = selectedYear === target.year && el('month-select')?.value === target.month;
  const row = samePeriod ? el(`row-${target.item.id}`) : null;
  const fallback = document.querySelector(`#header-${target.type} button`);
  const destination = row?.querySelector('button') || fallback;
  if (destination?.getClientRects?.().length) destination.focus();
  else el('btn-privacy-toggle')?.focus();
}
function closeDialog(restoreFocus = true) {
  const target = confirmation;
  el('delete-modal-overlay')?.classList.remove('open');
  confirmation = null;
  if (undo && el('delete-undo')) el('delete-undo').hidden = false;
  if (restoreFocus && target) {
    if (target.opener?.isConnected) target.opener.focus();
    else focusBack(target);
  }
}
function clearUndo() {
  clearInterval(timer); timer = null; undo = null;
  const notice = el('delete-undo');
  if (notice) notice.hidden = true;
  text('delete-undo-message', '');
}
onSessionChange(() => {
  closeDialog(false); clearUndo(); busy = false;
});
function tick() {
  if (!undo) return;
  const seconds = Math.max(0, Math.ceil((undo.expires - Date.now()) / 1000));
  text('delete-undo-time', `Desfazer disponível por ${seconds}s.`);
  if (!seconds && !busy) {
    if (document.activeElement === el('delete-undo-button')) focusBack(undo);
    clearUndo();
  }
}

export function requestDeletion(month, type, index) {
  if (busy || confirmation) return;
  const target = captureDeletion(month, type, index);
  if (!target) return;
  confirmation = { ...target, opener: document.activeElement };
  if (el('delete-undo')) el('delete-undo').hidden = true;
  text('delete-description', target.item.desc);
  const names = { fixed: 'Despesa fixa', variable: 'Gasto variável', income: 'Entrada' };
  text('delete-period', `${names[type]} · ${month}/${target.year}. Apenas este lançamento será excluído.`);
  text('delete-feedback', '');
  text('delete-warning', undo ? 'Uma nova exclusão substitui a opção de desfazer anterior.' : 'Você terá 15 segundos para desfazer após a confirmação.');
  const modal = el('delete-modal-overlay');
  el('delete-confirm').disabled = false; el('delete-cancel').disabled = false;
  el('delete-confirm').onclick = confirmDeletion;
  el('delete-cancel').onclick = () => { if (!busy) closeDialog(); };
  modal.onkeydown = event => {
    if (event.key === 'Escape') { event.preventDefault(); if (!busy) closeDialog(); }
    if (event.key === 'Tab') {
      const buttons = [...modal.querySelectorAll('button')].filter(button => !button.disabled);
      const first = buttons[0], last = buttons.at(-1);
      if (!first) { event.preventDefault(); return; }
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
  };
  modal.classList.add('open'); el('delete-cancel').focus();
}

export async function confirmDeletion() {
  if (!confirmation || busy) return;
  const target = confirmation;
  busy = true;
  el('delete-confirm').disabled = true; el('delete-cancel').disabled = true;
  el('delete-modal-overlay').focus();
  text('delete-feedback', 'Excluindo lançamento…');
  try {
    const result = await deleteTransaction(target);
    if (target.revision !== getSessionRevision()) return;
    clearUndo();
    undo = { ...target, expires: Date.now() + 15000 };
    closeDialog(false); refresh(); focusBack(target);
    text('delete-undo-message', result.storage === 'memory' ? 'Lançamento excluído na demonstração.' : 'Lançamento excluído.');
    el('delete-undo').hidden = false;
    el('delete-undo-button').disabled = false;
    el('delete-undo-button').onclick = undoDeletion;
    tick(); timer = setInterval(tick, 1000);
  } catch (error) {
    if (target.revision === getSessionRevision()) {
      refresh(); text('delete-feedback', 'Não foi possível excluir. ' + (error.code ? 'Confira sua conexão e seu acesso e tente novamente.' : error.message));
    }
  } finally {
    if (target.revision === getSessionRevision()) {
      busy = false; el('delete-confirm').disabled = false; el('delete-cancel').disabled = false;
      if (confirmation) el('delete-cancel').focus();
    }
  }
}

export async function undoDeletion() {
  if (!undo || busy) return;
  tick();
  if (!undo) return;
  const target = undo;
  busy = true; el('delete-undo-button').disabled = true;
  text('delete-undo-message', 'Restaurando lançamento…');
  try {
    await restoreTransaction(target);
    if (target.revision !== getSessionRevision()) return;
    clearUndo(); refresh(); focusBack(target);
  } catch (error) {
    if (target.revision === getSessionRevision()) {
      refresh(); text('delete-undo-message', 'Não foi possível restaurar. ' + (error.code ? 'Confira sua conexão e seu acesso e tente novamente.' : error.message));
    }
  } finally {
    if (target.revision === getSessionRevision()) {
      busy = false; el('delete-undo-button').disabled = false; tick();
    }
  }
}
