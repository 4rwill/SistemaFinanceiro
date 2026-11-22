import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js';
import * as identity from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js';
import { settings } from './settings.js';
import { ensureInitialTemplatesLoaded } from './templates.js';

async function startApplication() {
  const localHost = ['localhost', '127.0.0.1'].includes(location.hostname);
  let runtimeMode = 'emulator';
  if (localHost) {
    const response = await fetch('/runtime-config.json', { cache: 'no-store' });
    if (response.ok) {
      const config = await response.json();
      if (!['production', 'emulator'].includes(config.mode)) throw new Error('Modo local inválido.');
      runtimeMode = config.mode;
    } else if (response.status !== 404) {
      throw new Error('Não foi possível verificar o ambiente.');
    }
  }
  const local = localHost && runtimeMode === 'emulator';
  const realLocal = localHost && runtimeMode === 'production';
  const firebaseConfig = local ? {
    apiKey: 'demo-key', projectId: 'demo-sip-finance', authDomain: 'localhost',
  } : {
    apiKey: 'AIzaSyCCjtCPpxZThs4twrVY-F9Ya-bzjXxfdj8',
    authDomain: 'sip-finance.firebaseapp.com', projectId: 'sip-finance',
    storageBucket: 'sip-finance.firebasestorage.app', messagingSenderId: '444867374083',
    appId: '1:444867374083:web:5f59d79c0888d6418bb236',
  };
  const app = initializeApp(firebaseConfig);
  const auth = identity.getAuth(app);
  if (local) identity.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });

  let firestoreReady;
  const firebase = {
    ...identity, auth, provider: new identity.GoogleAuthProvider(), local, realLocal, settings,
    loadFirestore() {
      firestoreReady ??= import('https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js').then(store => {
        const db = store.getFirestore(app);
        if (local) store.connectFirestoreEmulator(db, '127.0.0.1', 8080);
        Object.assign(firebase, store, { db });
      });
      return firestoreReady;
    },
  };
  window.SIP_FIREBASE = firebase;

  const [{ initializeAccess }, { loadDataCloud }] = await Promise.all([
    import('./access.js'),
    import('./model.js'),
  ]);
  initializeAccess({
    async openApp(user, revision) {
      const [app] = await Promise.all([
        import('../script.js'), ensureInitialTemplatesLoaded(), loadDataCloud(),
      ]);
      await app.openApp(user, revision);
    },
    async openDemo(revision) {
      const [app] = await Promise.all([import('../script.js'), ensureInitialTemplatesLoaded()]);
      await app.openDemo(revision);
    },
  });
}

startApplication().catch(error => {
  console.error(error);
  document.getElementById('startup-message').textContent = 'Não foi possível iniciar. Confira a conexão e tente novamente.';
  const retry = document.getElementById('startup-retry');
  retry.hidden = false;
  retry.onclick = () => location.reload();
  retry.focus();
});
