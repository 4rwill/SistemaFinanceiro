import { db, selectedYear, getSessionRevision, saveData } from './model.js';

export function captureDeletion(month, type, index) {
  const list = db.years[selectedYear]?.months[month]?.[type];
  if (!list?.[index]) return null;
  return {
    year: selectedYear, month, type, index, revision: getSessionRevision(),
    item: structuredClone(list[index]), beforeId: list[index - 1]?.id, afterId: list[index + 1]?.id,
  };
}

function listFor(target) {
  if (target.revision !== getSessionRevision()) throw Error('A sessão mudou. Abra o lançamento novamente.');
  const list = db.years[target.year]?.months[target.month]?.[target.type];
  if (!list) throw Error('O período original não está mais disponível.');
  return list;
}

export function deleteTransaction(target) {
  return saveData(() => {
    const list = listFor(target);
    const index = list.findIndex(item => item.id === target.item.id);
    if (index < 0 || JSON.stringify(list[index]) !== JSON.stringify(target.item)) {
      throw Error('O lançamento foi alterado. Cancele e confira os dados antes de excluir.');
    }
    list.splice(index, 1);
  });
}

export function restoreTransaction(target) {
  return saveData(() => {
    const list = listFor(target);
    if (list.some(item => item.id === target.item.id)) throw Error('Esse lançamento já existe. Confira a lista.');
    const next = list.findIndex(item => item.id === target.afterId);
    const previous = list.findIndex(item => item.id === target.beforeId);
    const index = next >= 0 ? next : previous >= 0 ? previous + 1 : Math.min(target.index, list.length);
    list.splice(index, 0, structuredClone(target.item));
  });
}
