export let isPrivacyMode = true;
let storageKey;

export function loadPrivacyPreference(scope) {
  storageKey = scope ? `privacyMode:${scope}` : undefined;
  isPrivacyMode = true;
  if (!storageKey) return;
  try {
    isPrivacyMode = localStorage.getItem(storageKey) !== 'false';
  } catch {
    // O armazenamento pode estar bloqueado pelo navegador.
  }
}

export function togglePrivacyPreference() {
  isPrivacyMode = !isPrivacyMode;
  if (!storageKey) return;
  try {
    localStorage.setItem(storageKey, String(isPrivacyMode));
  } catch {
    // A preferência continua válida durante a sessão.
  }
}

export function formatCurrency(value) {
  return Number(value).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export function formatBRL(value) {
  return isPrivacyMode ? 'R$ •••••' : formatCurrency(value);
}

export function formatPercent(value) {
  return isPrivacyMode ? '•••%' : `${value}%`;
}

export function confirmUnmaskedExport(format) {
  return !isPrivacyMode || confirm(`O ${format} inclui os valores reais. Deseja baixar o arquivo?`);
}

export function showEditPrivacyNotice(id, editing) {
  const note = document.getElementById(id);
  if (note) note.hidden = !editing || !isPrivacyMode;
}
