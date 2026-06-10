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

export let currentUser = null; // Guarda quem está logado

// Estrutura Inicial do Banco de Dados
export let db = { months: {}, goals: [], cards: [] };
MONTHS.forEach((m) => {
  db.months[m] = { fixed: [], variable: [], income: [] };
});

// Permite substituir o conteúdo do db sem reatribuir o binding do módulo
export function setDb(newData) {
  // Limpa todas as propriedades existentes
  Object.keys(db).forEach((key) => delete db[key]);
  // Copia as novas propriedades
  Object.assign(db, newData);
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
  if (!currentUser) return;

  // Tenta pegar do Firebase
  const userRef = doc(firestore, 'users', currentUser.uid);
  const docSnap = await getDoc(userRef);

  if (docSnap.exists()) {
    // CENÁRIO 1: Já tem dados na nuvem -> Baixa e usa
    console.log('Dados encontrados na nuvem!');
    db = docSnap.data();
    // Garante integridade
    MONTHS.forEach((m) => {
      if (!db.months[m]) db.months[m] = { fixed: [], variable: [], income: [] };
    });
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
          db = { ...db, ...parsed };
        } catch (e) {
          // mantém db inicial se JSON inválido
        }
      } else {
        // Se cancelar, zera a memória RAM para não subir sujeira
        console.log('Iniciando conta limpa.');
        db = { months: {}, goals: [], cards: [] };
        MONTHS.forEach((m) => {
          db.months[m] = { fixed: [], variable: [], income: [] };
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
  if (!currentUser) return;

  const userRef = doc(firestore, 'users', currentUser.uid);

  try {
    await setDoc(userRef, db);
    if (typeof modelHooks.showToast === 'function') modelHooks.showToast();
    if (typeof modelHooks.updateCalculations === 'function') modelHooks.updateCalculations();
  } catch (e) {
    console.error('Erro ao salvar na nuvem:', e);
    alert('Erro ao salvar: Verifique sua internet.');
  }
}

export async function resetSystem() {
  if (confirm('CUIDADO: Isso apagará TODOS os dados NA NUVEM permanentemente. Continuar?')) {
    // 1. Zera a memória local
    db = { months: {}, goals: [], cards: [] };
    MONTHS.forEach((m) => {
      db.months[m] = { fixed: [], variable: [], income: [] };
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

