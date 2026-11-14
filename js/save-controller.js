import { db, MONTHS, saveData } from './model.js';

// Fronteira de UI: inicialização usa saveData diretamente para propagar o erro
// ao controle de acesso; ações HTML recebem null e não continuam o fluxo de sucesso.
export async function saveChanges(change, { onError } = {}) {
  try {
    return await saveData(change);
  } catch (error) {
    console.error('Não foi possível salvar:', error);
    if (error.code === 'app/session-changed') return null;
    if (error.code !== 'app/save-in-progress') {
      try { window.refreshActiveViews?.(); }
      catch (renderError) { console.error('Erro ao restaurar interface:', renderError); }
    }
    const messages = {
      'permission-denied': 'Seu acesso mudou. Atualize a página para verificar sua licença. A alteração não foi confirmada.',
      'app/access-denied': 'Seu acesso não está autorizado. Entre novamente para continuar.',
      'app/save-in-progress': 'Aguarde o salvamento atual antes de tentar novamente.',
    };
    const message = messages[error.code] || 'Não foi possível salvar. Confira sua conexão e tente novamente. O preenchimento foi mantido.';
    if (onError) onError(message);
    else alert(message);
    return null;
  }
}

export async function resetSystem() {
  if (!confirm('CUIDADO: Isso apagará TODOS os dados NA NUVEM permanentemente. Continuar?')) return;
  const result = await saveChanges(() => {
    Object.keys(db).forEach(key => delete db[key]);
    Object.assign(db, {
      years: { [new Date().getFullYear()]: { months: Object.fromEntries(
        MONTHS.map(month => [month, { fixed: [], variable: [], income: [] }]),
      ) } },
      goals: [], cards: [],
    });
  });
  if (result) location.reload();
}
