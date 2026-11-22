const templatePaths = {
  dashboard: 'templates/dashboard.html',
  monthly: 'templates/monthly.html',
  cards: 'templates/cards.html',
  goals: 'templates/goals.html',
};
const loadedTemplates = new Set();
const pendingTemplates = new Map();

function loadTemplate(containerId, templatePath) {
  if (pendingTemplates.has(containerId)) return pendingTemplates.get(containerId);
  const request = fetchTemplate(containerId, templatePath)
    .finally(() => pendingTemplates.delete(containerId));
  pendingTemplates.set(containerId, request);
  return request;
}

async function fetchTemplate(containerId, templatePath) {
  const container = document.getElementById(containerId);
  if (!container) throw new Error(`Container não encontrado: ${containerId}`);

  const response = await fetch(templatePath, { cache: 'no-cache' });
  if (!response.ok) throw new Error(`Falha ao carregar template: ${templatePath}`);
  const html = await response.text();
  if (!html.trim()) throw new Error(`Template vazio: ${templatePath}`);
  container.innerHTML = html;
  loadedTemplates.add(containerId);
}

export function isTemplateLoaded(containerId) {
  return loadedTemplates.has(containerId) && document.getElementById(containerId)?.innerHTML?.trim();
}

export async function ensureViewTemplateLoaded(viewId) {
  const containerId = `view-${viewId}`;
  if (isTemplateLoaded(containerId)) return;
  const templatePath = templatePaths[viewId];
  if (!templatePath) throw new Error(`Template desconhecido para viewId=${viewId}`);
  await loadTemplate(containerId, templatePath);
}

function ensureModalsLoaded() {
  if (!isTemplateLoaded('modal-root')) return loadTemplate('modal-root', 'templates/modals.html');
}

export function ensureInitialTemplatesLoaded() {
  const activeView = document.querySelector('.view-section.active').id.slice('view-'.length);
  return Promise.all([ensureModalsLoaded(), ensureViewTemplateLoaded(activeView)]);
}
