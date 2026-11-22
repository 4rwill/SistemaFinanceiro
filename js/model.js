// Model: estado de dados + integração Firebase (Firestore/Auth)

// --- CONFIGURAÇÃO E DADOS ---
export const DB_KEY = 'SIP_FINANCE_V3';
import { MONTHS, monthlySummary } from './finance.js';
import { dueDateInMonth } from './due-dates.js';
export { MONTHS };

// --- FIREBASE SETUP (O NOVO MOTOR) ---
// Pega as ferramentas que carregamos no HTML (window.SIP_FIREBASE)
const firebase = window.SIP_FIREBASE;
const {
  auth,
  provider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
} = firebase;

let licensed = false;
let demoMode = false;
let sessionRevision = 0;
const sessionListeners = new Set();
export function onSessionChange(listener) {
  sessionListeners.add(listener);
  return () => sessionListeners.delete(listener);
}
function advanceSession() {
  sessionRevision++;
  sessionListeners.forEach(listener => listener());
}
export function getSessionRevision() { return sessionRevision; }
let pendingSave = null;
export function setSessionAccess(value) { advanceSession(); licensed = value; demoMode = false; }
export function resetMemory() {
  advanceSession();
  Object.keys(db).forEach(key => delete db[key]);
  Object.assign(db, { years: { [new Date().getFullYear()]: { months: createEmptyMonths() } }, goals: [], cards: [] });
}
export function beginDemo() {
  resetMemory(); licensed = false; demoMode = true;
  const today = new Date();
  const year = today.getFullYear();
  const monthIndex = today.getMonth();
  const months = db.years[year].months;
  const month = MONTHS[monthIndex];
  const dateOn = day => dueDateInMonth(year, monthIndex, day);
  const date = dateOn(today.getDate());
  months[month].income = [{ id: 101, desc: 'Salário demonstrativo', val: 6500 }];
  months[month].fixed = [
    { id: 102, desc: 'Moradia', val: 1600, cat: 'MORADIA', paid: true, dueDay: 10 },
    { id: 105, desc: 'Internet', val: 89.90, cat: 'CONTAS', paid: false, dueDay: today.getDate() },
    { id: 106, desc: 'Assinatura', val: 35, cat: 'SERVIÇOS', paid: false },
  ];
  months[month].variable = [
    { id: 103, desc: 'Mercado', val: 380, cat: 'ALIMENTAÇÃO', paid: true, date },
    { id: 107, desc: 'Compra no cartão', val: 145.80, cat: 'COMPRAS', method: 'demo-card',
      date: dateOn(Math.min(today.getDate(), 20)) },
    { id: 108, desc: 'Livraria', val: 72.90, cat: 'EDUCAÇÃO', method: 'demo-card',
      date: dateOn(23) },
    { id: 109, desc: 'Pagamento parcial do cartão', val: 45.80, cat: 'Cartão de Crédito', method: 'debit',
      date, invoicePayment: { cardId: 'demo-card', year, month: monthIndex } },
    { id: 110, desc: 'Passagens', val: 160, cat: 'TRANSPORTE', method: 'demo-travel', date: dateOn(Math.min(today.getDate(), 15)) },
    { id: 111, desc: 'Supermercado', val: 240, cat: 'ALIMENTAÇÃO', method: 'demo-home', date: dateOn(Math.min(today.getDate(), 18)) },
    { id: 112, desc: 'Almoço', val: 70, cat: 'ALIMENTAÇÃO', method: 'demo-shared', date: dateOn(Math.min(today.getDate(), 22)) },
  ];
  db.cards = [
    { id: 'demo-card', name: 'Cartão demonstração', limit: 5000, closing: '20', dueDay: 27, color: '#4338ca' },
    { id: 'demo-travel', name: 'Cartão viagens', limit: 2000, closing: '15', dueDay: 24, color: '#119b8b' },
    { id: 'demo-home', name: 'Compras da casa', limit: 2500, closing: '18', dueDay: 26, color: '#3675bd' },
    { id: 'demo-shared', name: 'Cartão compartilhado', limit: 1500, closing: '22', dueDay: 30, color: '#c06c27' },
    { id: 'demo-reserve', name: 'Cartão reserva', limit: 1000, closing: '23', dueDay: 29, color: '#985582' },
  ];
  db.goals = [{ id: 104, name: 'Reserva de emergência', target: 15000, current: 4200, date: `${new Date().getFullYear()+1}-12-01`, icon: 'fa-shield-alt' }];
}
export let currentUser = null; // Guarda quem está logado

// --- ANO SELECIONADO ---
export let selectedYear = new Date().getFullYear();

export function setSelectedYear(year) {
  selectedYear = year;
  ensureYearExists(year);
}

// --- ESTRUTURA DE DADOS COM SUPORTE A MÚLTIPLOS ANOS ---

// Cria estrutura de meses vazia para um ano
function createEmptyMonths() {
  const months = {};
  MONTHS.forEach((m) => {
    months[m] = { fixed: [], variable: [], income: [] };
  });
  return months;
}

// Estrutura Inicial do Banco de Dados (agora com years)
const currentYear = new Date().getFullYear();
export let db = {
  years: { [currentYear]: { months: createEmptyMonths() } },
  goals: [],
  cards: [],
};

// Garante que um ano exista na estrutura
export function ensureYearExists(year) {
  if (!db.years) db.years = {};
  if (!db.years[year]) {
    db.years[year] = { months: createEmptyMonths() };
  }
  // Garante integridade dos meses dentro do ano
  MONTHS.forEach((m) => {
    if (!db.years[year].months[m]) {
      db.years[year].months[m] = { fixed: [], variable: [], income: [] };
    }
  });
}

// Acessor centralizado: retorna os meses do ano selecionado
export function getMonths() {
  ensureYearExists(selectedYear);
  return db.years[selectedYear].months;
}

// Retorna lista de anos disponíveis no db (ordenados)
export function getAvailableYears() {
  if (!db.years) return [currentYear];
  const years = Object.keys(db.years).map(Number).sort((a, b) => a - b);
  // Garante que o ano atual e o próximo estejam disponíveis
  const thisYear = new Date().getFullYear();
  if (!years.includes(thisYear)) years.push(thisYear);
  return years.sort((a, b) => a - b);
}

// Retorna o saldo histórico acumulado de todos os anos anteriores ao ano alvo
export function getAccumulatedBalanceUpToYear(targetYear) {
  return monthlySummary(db, targetYear, -1).balance;
}

// Permite substituir o conteúdo do db sem reatribuir o binding do módulo
export function setDb(newData) {
  // Limpa todas as propriedades existentes
  Object.keys(db).forEach((key) => delete db[key]);
  // Copia as novas propriedades
  Object.assign(db, newData);

  // Migra dados legados se necessário (importação de backup antigo)
  migrateIfNeeded();
}

// --- MIGRAÇÃO DE DADOS LEGADOS ---
// Detecta a estrutura antiga (sem `years`) e converte automaticamente
function migrateIfNeeded() {
  if (db.months && !db.years) {
    console.log('Migrando dados legados para estrutura com anos...');
    const yearToUse = new Date().getFullYear();
    db.years = { [yearToUse]: { months: db.months } };
    delete db.months;
  }

  // Garante que years existe
  if (!db.years) {
    db.years = { [new Date().getFullYear()]: { months: createEmptyMonths() } };
  }

  // Garante que goals e cards existam
  if (!db.goals) db.goals = [];
  if (!db.cards) db.cards = [];
}

// Hooks opcionais para o resto do app (View/Controller)
let modelHooks = {
  showToast: null,
  updateCalculations: null,
};

export function setModelHooks(hooks = {}) {
  modelHooks = { ...modelHooks, ...hooks };
}

// --- AUTH OBSERVER ---
// Mantém a lógica de observer no Model, mas permite que o Controller lide com UI via callbacks
export function startAuthObserver(handler) {
  return onAuthStateChanged(auth, async (user) => {
    advanceSession();
    currentUser = user || null;
    await handler(user || null);
  });
}

// --- FUNÇÕES DE AUTH (GOOGLE) ---
export async function loginGoogle() {
  try {
    const status = document.getElementById('login-status');
    if (status) status.innerText = 'Abrindo popup do Google...';
    await signInWithPopup(auth, provider);
  } catch (error) {
    alert('Erro no login: ' + error.message);
  }
}

export async function logoutGoogle() {
  if (confirm('Deseja sair da conta?')) {
    await signOut(auth);
    location.reload(); // Recarrega para limpar memória
  }
}

// --- GERENCIAMENTO DE DADOS (NA NUVEM) ---
export async function loadDataCloud() {
  if (!currentUser || !licensed || demoMode) throw new Error("Acesso não autorizado.");
  const loadingUid = currentUser.uid;
  const loadingRevision = sessionRevision;

  // Tenta pegar do Firebase
  const { db: firestore, doc, getDoc } = firebase;
  const userRef = doc(firestore, 'users', loadingUid);
  const docSnap = await getDoc(userRef);
  if (sessionRevision !== loadingRevision || currentUser?.uid !== loadingUid || !licensed || demoMode) {
    throw saveError('app/session-changed', 'Sessão alterada durante carregamento.');
  }

  if (!docSnap.exists() && docSnap.metadata?.fromCache) {
    throw new Error('Não foi possível confirmar os dados da conta no servidor.');
  }
  if (docSnap.exists()) {
    // CENÁRIO 1: Já tem dados na nuvem -> Baixa e usa
    console.log('Dados encontrados na nuvem!');
    const data = docSnap.data();

    // Limpa e carrega
    Object.keys(db).forEach((key) => delete db[key]);
    Object.assign(db, data);

    // Migra se for estrutura legada (sem years)
    const wasMigrated = !!(db.months && !db.years);
    migrateIfNeeded();

    // Garante integridade do ano selecionado
    ensureYearExists(selectedYear);

    // Se migrou, salva a nova estrutura na nuvem
    if (wasMigrated) {
      console.log('Estrutura legada migrada. Salvando nova versão na nuvem...');
      await saveData();
    }
  } else {
    // CENÁRIO 2: Primeira vez na nuvem (Novo Usuário)
    console.log('Conta nova detectada.');

    // Verifica se tem dados LOCAIS (do uso antigo)
    const localData = localStorage.getItem(DB_KEY);

    if (localData) {
      // Pergunta antes de copiar
      const desejaImportar = confirm(
        'Encontramos dados salvos neste dispositivo. Deseja importá-los para sua nova conta?\n\nOK = Sim, importar dados antigos.\nCancelar = Não, começar conta zerada.',
      );

      if (desejaImportar) {
        console.log('Migrando dados locais para a nuvem...');
        try {
          const parsed = JSON.parse(localData);
          Object.keys(db).forEach((key) => delete db[key]);
          Object.assign(db, parsed);
          migrateIfNeeded();
        } catch (e) {
          // mantém db inicial se JSON inválido
        }
      } else {
        // Se cancelar, zera a memória RAM para não subir sujeira
        console.log('Iniciando conta limpa.');
        Object.keys(db).forEach((key) => delete db[key]);
        Object.assign(db, {
          years: { [new Date().getFullYear()]: { months: createEmptyMonths() } },
          goals: [],
          cards: [],
        });
      }
    }
    // Salva o estado inicial na nuvem (seja importado ou zerado)
    await saveData();
  }

  if (typeof modelHooks.updateCalculations === 'function') {
    modelHooks.updateCalculations();
  }
}

function saveError(code, message) {
  return Object.assign(new Error(message), { code });
}

// O callback deve ser síncrono. Alterações de usuário entram aqui, antes da gravação,
// para que uma falha possa desfazê-las sem perder o preenchimento dos formulários.
// Resolve com { storage: 'cloud' | 'memory' }; rejeita em qualquer falha.
export async function saveData(change = () => {}) {
  if (!demoMode && (!currentUser || !licensed)) {
    throw saveError('app/access-denied', 'Acesso não autorizado.');
  }
  const revision = sessionRevision;
  if (pendingSave?.revision === revision) {
    throw saveError('app/save-in-progress', 'Aguarde o salvamento atual antes de tentar novamente.');
  }
  const operation = { revision };
  const before = structuredClone(db);
  const storage = demoMode ? 'memory' : 'cloud';
  pendingSave = operation;
  try {
    change(db);
    if (storage === 'cloud') {
      const { db: firestore, doc, setDoc } = firebase;
      const userRef = doc(firestore, 'users', currentUser.uid);
      await setDoc(userRef, structuredClone(db));
    }
    if (revision !== sessionRevision) {
      throw saveError('app/session-changed', 'A sessão mudou durante o salvamento.');
    }
  } catch (error) {
    // Uma operação antiga nunca deve restaurar dados por cima da sessão nova.
    if (revision === sessionRevision) {
      Object.keys(db).forEach(key => delete db[key]);
      Object.assign(db, before);
    } else {
      throw saveError('app/session-changed', 'A sessão mudou durante o salvamento.');
    }
    throw error;
  } finally {
    if (pendingSave === operation) pendingSave = null;
  }
  const result = { storage };
  // Falha de renderização não transforma uma gravação confirmada em falha de dados.
  for (const [hook, args] of [['showToast', [result]], ['updateCalculations', []]]) {
    try { modelHooks[hook]?.(...args); }
    catch (error) { console.error('Erro ao atualizar interface após salvar:', error); }
  }
  return result;
}
