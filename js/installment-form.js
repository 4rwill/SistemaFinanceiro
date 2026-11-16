import { db, MONTHS, onSessionChange } from './model.js';
import { buildInstallments, installmentSchedule, MAX_INSTALLMENTS } from './installments.js';
import { formatCurrency } from './privacy.js';
import { parseCurrency } from './view.js';

const el = id => document.getElementById(id);
const bound = new WeakSet();
let variablePurchase = false;
let originalPurchase;

onSessionChange(() => {
  variablePurchase = false;
  originalPurchase = undefined;
  const preview = el('trans-installment-preview');
  if (preview) preview.hidden = true;
  for (const id of ['trans-installment-rows', 'trans-installment-summary']) {
    const node = el(id);
    if (node) node.textContent = '';
  }
});

export function readInstallments(card, value, date) {
  if (!card || originalPurchase?.invoicePayment || el('trans-card-kind')?.value !== 'installments') return null;
  const count = Number(el('trans-installment-count').value);
  const existing = installmentSchedule(originalPurchase);
  if (existing.length && existing.length === count && Number(originalPurchase.val) === value && originalPurchase.date === date && originalPurchase.method === card.id) {
    return existing;
  }
  return buildInstallments(value, count, date, card);
}

export function wantsInstallments(card) {
  return Boolean(card && !originalPurchase?.invoicePayment && el('trans-card-kind')?.value === 'installments');
}

export function updateInstallmentForm() {
  const field = el('field-installments');
  if (!field) return;
  const method = document.querySelector('input[name="trans-method"]:checked')?.value;
  const card = variablePurchase && db.cards.find(item => item.id === method);
  const enabled = Boolean(card && !originalPurchase?.invoicePayment);
  field.hidden = !enabled;
  const label = el('trans-value-label');
  if (label) label.textContent = enabled ? 'Valor total da compra (R$)' : 'Valor (R$)';
  const wants = enabled && wantsInstallments(card);
  el('trans-installment-options').hidden = !wants;
  const parts = wants ? readInstallments(card, parseCurrency(el('trans-val').value), el('trans-date').value) : null;
  const preview = el('trans-installment-preview');
  preview.hidden = !parts;
  const rows = el('trans-installment-rows');
  const summary = el('trans-installment-summary');
  if (!parts) {
    rows.textContent = '';
    summary.textContent = '';
    return;
  }
  const first = parts[0].val;
  const even = parts.every(part => part.val === first);
  summary.textContent = `${parts.length} parcelas${even ? ` de ${formatCurrency(first)}` : ''}`;
  el('trans-installment-rounding').hidden = even;
  rows.innerHTML = parts.map(part => `<li><span>${part.number} de ${parts.length} · ${MONTHS[part.month].replace('marco', 'março')} de ${part.year}</span><strong>${formatCurrency(part.val)}</strong></li>`).join('');
}

export function configureInstallmentForm(type, item) {
  const kind = el('trans-card-kind');
  if (!kind) return;
  variablePurchase = type === 'variable';
  originalPurchase = item;
  const parts = installmentSchedule(item);
  const count = el('trans-installment-count');
  kind.value = parts.length ? 'installments' : 'single';
  el('trans-installment-scope').hidden = !parts.length;
  count.value = String(parts.length || 2);
  count.max = String(MAX_INSTALLMENTS);
  for (const field of [kind, count, el('trans-val'), el('trans-date')]) {
    if (bound.has(field)) continue;
    field.addEventListener('input', updateInstallmentForm);
    bound.add(field);
  }
  updateInstallmentForm();
}
