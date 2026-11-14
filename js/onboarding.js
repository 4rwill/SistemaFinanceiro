import { db, getSessionRevision } from './model.js';

let guideSession;

export function getOnboardingProgress(data) {
  const months = Object.values(data.years || {}).flatMap(year => Object.values(year.months || {}));
  return {
    income: months.some(month => month.income?.length),
    expense: months.some(month => month.fixed?.length || month.variable?.length),
    card: Boolean(data.cards?.length),
  };
}

export function startOnboarding(uid) {
  const key = `sip.finance.first-steps:${uid}`;
  let preference;
  try { preference = localStorage.getItem(key); } catch { /* The guide still works in memory. */ }
  const newAccount = !Object.values(getOnboardingProgress(db)).some(Boolean) && !db.goals?.length;
  guideSession = { key, revision: getSessionRevision(), visible: preference === 'open' };
  if (preference !== 'open' && preference !== 'hidden' && newAccount) setOnboardingVisible(true);
}

export function setOnboardingVisible(visible) {
  if (guideSession?.revision !== getSessionRevision()) return;
  guideSession.visible = visible;
  try { localStorage.setItem(guideSession.key, visible ? 'open' : 'hidden'); } catch { /* Keep the session preference. */ }
}

export function renderOnboarding() {
  const panel = document.getElementById('first-steps');
  const reopen = document.getElementById('first-steps-reopen');
  if (!panel || !reopen) return false;
  const available = guideSession?.revision === getSessionRevision();
  panel.hidden = !available || !guideSession.visible;
  reopen.hidden = !available || guideSession.visible;
  if (panel.hidden) return false;

  const progress = getOnboardingProgress(db);
  const completed = Object.values(progress).filter(Boolean).length;
  document.getElementById('first-steps-progress').textContent = completed === 3
    ? 'Primeiros passos concluídos' : `${completed} de 3 etapas concluídas`;
  document.getElementById('first-steps-meter').value = completed;
  for (const [step, done] of Object.entries(progress)) {
    document.getElementById(`first-steps-${step}`).hidden = done;
    document.getElementById(`first-steps-${step}-done`).hidden = !done;
  }
  return true;
}
