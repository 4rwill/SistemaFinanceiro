import { getSessionRevision } from './model.js';
import { isCalendarDate, isCalendarDay } from './due-dates.js';

const fieldIds = ['trans-desc', 'trans-val', 'trans-date', 'trans-due-day', 'trans-installment-count'];
const boundFields = new WeakSet();
let pending = null;

function clearFieldError(id) {
  document.getElementById(id)?.removeAttribute('aria-invalid');
  const error = document.getElementById(`${id}-error`);
  if (error) error.textContent = '';
}

export function showTransactionFeedback(message = '', state = '') {
  const feedback = document.getElementById('trans-feedback');
  if (!feedback) return;
  feedback.textContent = message;
  feedback.dataset.state = state;
}

export function isTransactionSaving() {
  return pending?.revision === getSessionRevision();
}

function restoreControls(operation) {
  operation.controls.forEach(([control, disabled]) => { control.disabled = disabled; });
  operation.button.textContent = operation.label;
  operation.fields.removeAttribute('aria-busy');
}

export function resetTransactionFeedback() {
  // Um novo contexto pode reabrir o modal enquanto a gravação antiga termina.
  // A operação antiga não deve reabilitar ou fechar o formulário novo.
  if (pending) { restoreControls(pending); pending = null; }
  fieldIds.forEach(id => {
    clearFieldError(id);
    const field = document.getElementById(id);
    if (field && !boundFields.has(field)) {
      field.addEventListener('input', () => {
        clearFieldError(id);
        const feedback = document.getElementById('trans-feedback');
        if (feedback?.dataset.state === 'validation' &&
            !fieldIds.some(fieldId => document.getElementById(fieldId)?.getAttribute('aria-invalid') === 'true')) {
          showTransactionFeedback();
        }
      });
      boundFields.add(field);
    }
  });
  showTransactionFeedback();
}

export function validateTransaction({ description, value, type, dueDay }) {
  fieldIds.forEach(clearFieldError);
  const errors = [];
  if (!description) errors.push(['trans-desc', 'Informe uma descrição para o lançamento.']);
  if (!Number.isFinite(value) || value <= 0) errors.push(['trans-val', 'Informe um valor maior que zero.']);
  if (type === 'variable') {
    const date = document.getElementById('trans-date');
    if (!isCalendarDate(date.value) || date.validity?.valid === false || date.value < date.min || date.value > date.max) {
      errors.push(['trans-date', 'Escolha uma data válida dentro do mês selecionado.']);
    }
  }
  if (type === 'fixed' && (document.getElementById('trans-due-day')?.validity?.badInput || (dueDay && !isCalendarDay(dueDay)))) {
    errors.push(['trans-due-day', 'Informe um dia inteiro entre 1 e 31.']);
  }
  return showFieldErrors(errors);
}

export function showFieldErrors(errors) {
  errors.forEach(([id, message]) => {
    document.getElementById(id).setAttribute('aria-invalid', 'true');
    document.getElementById(`${id}-error`).textContent = message;
  });
  if (errors.length) {
    showTransactionFeedback('Confira os campos indicados para continuar.', 'validation');
    document.getElementById(errors[0][0]).focus();
    return false;
  }
  return true;
}

export function beginTransactionSave() {
  const modal = document.getElementById('trans-modal-overlay');
  const button = document.getElementById('trans-save');
  const operation = {
    revision: getSessionRevision(), modal, button, label: button.textContent,
    fields: document.getElementById('trans-fields'),
    controls: [...modal.querySelectorAll('input, select, textarea, button')].map(control => [control, control.disabled]),
  };
  pending = operation;
  operation.controls.forEach(([control]) => { control.disabled = true; });
  document.getElementById('trans-modal-title').focus({ preventScroll: true });
  // O status fica fora desta região ocupada para anunciar "Salvando" imediatamente.
  operation.fields.setAttribute('aria-busy', 'true');
  button.textContent = 'Salvando…';
  showTransactionFeedback('Salvando seu lançamento…', 'saving');
  return operation;
}

export function finishTransactionSave(operation) {
  if (pending !== operation) return false;
  restoreControls(operation);
  pending = null;
  const sameSession = operation.revision === getSessionRevision();
  if (sameSession) operation.button.focus();
  return sameSession;
}
