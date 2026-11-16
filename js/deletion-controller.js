import { db, selectedYear, getSessionRevision, onSessionChange } from './model.js';
import { hasInstallmentPayments } from './finance.js';
import { installmentSchedule, INSTALLMENT_PAYMENT_LOCK } from './installments.js';
import { captureDeletion, deleteTransaction, restoreTransaction } from './deletion-service.js';
import { openDialog, closeDialog } from './modal.js';

let confirmation = null, undo = null, busy = false, timer;
const el = id => document.getElementById(id);
const text = (id, value) => { const node = el(id); if (node) node.textContent = value; };
function refresh() { window.refreshActiveViews?.(); }
function focusBack(target) {
  const samePeriod = selectedYear === target.year && el('month-select')?.value === target.month;
  const row = samePeriod ? el(`row-${target.item.id}`) : null;
  const fallback = document.querySelector(`#header-${target.type} button`);
  const destination = row?.querySelector('[data-edit-transaction]') || fallback;
  if (destination?.getClientRects?.().length) destination.focus();
  else el('btn-privacy-toggle')?.focus();
}
function closeDeletionDialog(restoreFocus = true) {
  const target = confirmation;
  closeDialog(el('delete-modal-overlay'), restoreFocus);
  confirmation = null;
  if (undo && el('delete-undo')) el('delete-undo').hidden = false;
  if (restoreFocus && target) {
    if (!target.opener?.isConnected) focusBack(target);
  }
}
function clearUndo() {
  clearInterval(timer); timer = null; undo = null;
  const notice = el('delete-undo');
  if (notice) notice.hidden = true;
  text('delete-undo-message', '');
}
onSessionChange(() => {
  closeDeletionDialog(false); clearUndo(); busy = false;
  for (const id of ['delete-description', 'delete-period', 'delete-warning', 'delete-feedback']) text(id, '');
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
  if (hasInstallmentPayments(db, target.item)) return alert(INSTALLMENT_PAYMENT_LOCK);
  confirmation = { ...target, opener: document.activeElement };
  if (el('delete-undo')) el('delete-undo').hidden = true;
  text('delete-description', target.item.desc);
  const names = { fixed: 'Despesa fixa', variable: 'Gasto variável', income: 'Entrada' };
  const parts = installmentSchedule(target.item);
  const scope = parts.length ? `A compra inteira e suas ${parts.length} parcelas serão excluídas.` : 'Apenas este lançamento será excluído.';
  text('delete-period', `${names[type]} · ${month}/${target.year}. ${scope}`);
  text('delete-feedback', '');
  text('delete-warning', undo ? 'Uma nova exclusão substitui a opção de desfazer anterior.' : 'Você terá 15 segundos para desfazer após a confirmação.');
  const modal = el('delete-modal-overlay');
  el('delete-confirm').disabled = false; el('delete-cancel').disabled = false;
  el('delete-confirm').onclick = confirmDeletion;
  const dismiss = () => { if (!busy) closeDeletionDialog(); };
  el('delete-cancel').onclick = dismiss;
  openDialog(modal, el('delete-cancel'), dismiss);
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
    closeDeletionDialog(false); refresh(); focusBack(target);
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
