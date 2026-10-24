// Model: estado de dados + integração Firebase (Firestore/Auth)

// --- CONFIGURAÇÃO E DADOS ---
export const DB_KEY = 'SIP_FINANCE_V3';
export const MONTHS = [
  'janeiro',
  'fevereiro',
  'marco',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
];

// --- FIREBASE SETUP (O NOVO MOTOR) ---
// Pega as ferramentas que carregamos no HTML (window.SIP_FIREBASE)
export const {
  db: firestore,
  auth,
  provider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  doc,
  getDoc,
  setDoc,
} = window.SIP_FIREBASE;

let licensed = false;
let demoMode = false;
export function setSessionAccess(value) { licensed = value; demoMode = false; }
export function resetMemory() {
  Object.keys(db).forEach(key => delete db[key]);
  Object.assign(db, { years: { [new Date().getFullYear()]: { months: createEmptyMonths() } }, goals: [], cards: [] });
}
export function beginDemo() {
  resetMemory(); licensed = false; demoMode = true;
  const months = db.years[new Date().getFullYear()].months;
  const month = MONTHS[new Date().getMonth()];
  months[month].income = [{ id: 101, desc: 'Salário demonstrativo', val: 6500 }];
  months[month].fixed = [{ id: 102, desc: 'Moradia', val: 1600, cat: 'MORADIA', paid: true }];
  months[month].variable = [{ id: 103, desc: 'Mercado', val: 380, cat: 'ALIMENTAÇÃO', paid: true, date: new Date().toISOString().slice(0,10) }];
  db.cards = [{ id: 'demo-card', name: 'Cartão demonstração', limit: 5000, closing: '20', color: '#4338ca' }];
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
  let accumulated = 0;
  if (!db.years) return 0;

  const previousYears = Object.keys(db.years)
    .map(Number)
    .filter((y) => y < targetYear)
    .sort((a, b) => a - b);

  previousYears.forEach((y) => {
    const monthsData = db.years[y].months;
    if (!monthsData) return;
    MONTHS.forEach((m) => {
      const d = monthsData[m];
      if (!d) return;
      const inc = d.income.reduce((a, b) => a + Number(b.val), 0);
      const fixedPaid = d.fixed.filter((x) => x.paid).reduce((a, b) => a + Number(b.val), 0);
      const expVar = d.variable.reduce((a, b) => {
        if (!b.method || b.method === 'debit') return a + Number(b.val);
        return a;
      }, 0);
      accumulated += inc - (fixedPaid + expVar);
    });
  });

  return accumulated;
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

  // Tenta pegar do Firebase
  const userRef = doc(firestore, 'users', currentUser.uid);
  const docSnap = await getDoc(userRef);
  if (currentUser?.uid !== loadingUid || !licensed || demoMode) throw new Error("Sessão alterada durante carregamento.");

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

// Função de Salvar atualizada para o Firebase
export async function saveData() {
  if (demoMode) {
    modelHooks.updateCalculations?.();
    return;
  }
  if (!currentUser || !licensed) throw new Error('Acesso não autorizado.');

  const userRef = doc(firestore, 'users', currentUser.uid);

  try {
    await setDoc(userRef, db);
    if (typeof modelHooks.showToast === 'function') modelHooks.showToast();
    if (typeof modelHooks.updateCalculations === 'function') modelHooks.updateCalculations();
  } catch (e) {
    console.error('Erro ao salvar na nuvem:', e);
    alert(e.code === 'permission-denied' ? 'Seu acesso mudou. Atualize a página para verificar sua licença.' : 'Erro ao salvar: confira sua conexão.');
  }
}

export async function resetSystem() {
  if (confirm('CUIDADO: Isso apagará TODOS os dados NA NUVEM permanentemente. Continuar?')) {
    // 1. Zera a memória local (nova estrutura com years)
    Object.keys(db).forEach((key) => delete db[key]);
    Object.assign(db, {
      years: { [new Date().getFullYear()]: { months: createEmptyMonths() } },
      goals: [],
      cards: [],
    });

    // Feedback visual para o usuário não achar que travou
    const statusToast = document.getElementById('toast');
    if (statusToast) {
      statusToast.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Apagando nuvem...';
      statusToast.classList.add('show');
    }

    // 2. ESPERA o Firebase confirmar que apagou lá na nuvem
    await saveData();

    // 3. Só agora recarrega a página
    location.reload();
  }
}
