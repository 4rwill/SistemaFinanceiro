import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { doc, collection, getDoc, getDocs, setDoc, updateDoc, deleteDoc, writeBatch, runTransaction, serverTimestamp, Timestamp, setLogLevel } from 'firebase/firestore';

setLogLevel('silent');
const env = await initializeTestEnvironment({
  projectId: 'demo-sip-finance',
  firestore: { host: '127.0.0.1', port: Number((process.env.FIRESTORE_EMULATOR_HOST||'127.0.0.1:8080').split(':').pop()), rules: await readFile(new URL('access.rules', import.meta.url), 'utf8') },
});
let count = 0;
async function check(name, operation, allowed = true) {
  await (allowed ? assertSucceeds(operation()) : assertFails(operation()));
  console.log(`PASS: ${name}`); count++;
}
const db = uid => env.authenticatedContext(uid, { email: `${uid}@example.test`, email_verified: true }).firestore();
const client = db('client'), seller = db('seller'), owner = db('owner'), blocked = db('blocked'), pending = db('pending');
const guest = env.unauthenticatedContext().firestore();
const now = Timestamp.now();
async function seed(path, data) {
  await env.withSecurityRulesDisabled(async ctx => setDoc(doc(ctx.firestore(), path), data));
}
function writes(store, uid, previous, overrides = {}) {
  const ref = doc(store, 'licenses', uid);
  const eventRef = doc(collection(store, 'licenseEvents'));
  const status = previous?.status === 'active' ? 'blocked' : 'active';
  const actor = store === owner ? 'owner' : store === client ? 'client' : 'seller';
  const license = {
    status, createdAt: previous?.createdAt ?? serverTimestamp(), createdBy: previous?.createdBy ?? actor,
    updatedAt: serverTimestamp(), updatedBy: actor, revision: (previous?.revision ?? 0) + 1, lastEventId: eventRef.id,
    ...overrides.license,
  };
  const event = {
    targetUid: uid, action: previous ? status === 'blocked' ? 'block' : 'reactivate' : 'grant',
    previousStatus: previous?.status ?? null, newStatus: status, actorUid: actor,
    createdAt: serverTimestamp(), revision: license.revision, ...overrides.event,
  };
  return { ref, eventRef, license, event };
}
async function change(store, uid, overrides = {}, mode = 'both') {
  const snap = await getDoc(doc(store, 'licenses', uid));
  const w = writes(store, uid, snap.exists() ? snap.data() : null, overrides);
  const batch = writeBatch(store);
  if (mode !== 'event') batch.set(w.ref, w.license);
  if (mode !== 'license') batch.set(w.eventRef, w.event);
  await batch.commit();
  return w;
}
try {
  await env.clearFirestore();
  for (const [uid, role] of [['seller','seller'],['owner','owner']]) await seed(`admins/${uid}`, { role, createdAt: now, createdBy: 'bootstrap' });
  for (const [uid,status] of [['client','active'],['blocked','blocked']]) {
    await seed(`licenses/${uid}`, { status, createdAt: now, createdBy:'owner', updatedAt:now, updatedBy:'owner', revision:1, lastEventId:'seed' });
    await seed(`users/${uid}`, { simulated: true });
  }
  await check('ativo lê finanças próprias', () => getDoc(doc(client,'users/client')));
  await check('ativo grava finanças próprias', () => setDoc(doc(client,'users/client'), { simulated: true }));
  for (const [name,store,uid] of [['visitante',guest,'client'],['bloqueado',blocked,'blocked'],['sem licença',pending,'pending'],['vendedor sem licença',seller,'seller']]) {
    await check(`${name}: leitura financeira negada`, () => getDoc(doc(store,'users',uid)),false);
    await check(`${name}: gravação financeira negada`, () => setDoc(doc(store,'users',uid),{}),false);
  }
  for (const [name,store] of [['cliente',client],['vendedor',seller],['proprietário',owner]]) {
    await check(`${name}: finanças alheias negadas`,()=>getDoc(doc(store,'users/blocked')),false);
  }
  await check('cliente consulta licença própria',()=>getDoc(doc(client,'licenses/client')));
  for (const name of ['licenses','accessProfiles','admins','licenseEvents']) await check(`cliente não lista ${name}`,()=>getDocs(collection(client,name)),false);
  await check('cliente não lê licença alheia',()=>getDoc(doc(client,'licenses/blocked')),false);
  await check('cliente não altera própria licença',()=>change(client,'client'),false);
  for (const store of [seller,owner]) {
    const uid = store === seller ? 'sale-target' : 'owner-target';
    await check(`${uid}: liberação`,()=>change(store,uid));
    await check(`${uid}: bloqueio`,()=>change(store,uid));
    await check(`${uid}: reativação`,()=>change(store,uid));
    await check(`${uid}: lista licenças`,()=>getDocs(collection(store,'licenses')));
    await check(`${uid}: lista perfis`,()=>getDocs(collection(store,'accessProfiles')));
    await check(`${uid}: lista eventos`,()=>getDocs(collection(store,'licenseEvents')));
    await check(`${uid}: não cria administrador`,()=>setDoc(doc(store,'admins/intruder'),{role:'owner',createdAt:serverTimestamp(),createdBy:'seller'}),false);
  }
  await check('cliente não concede papel',()=>setDoc(doc(client,'admins/client'),{role:'owner'}),false);
  await check('licença isolada negada',()=>change(seller,'isolated',{},'license'),false);
  await check('evento órfão negado',()=>change(seller,'orphan',{},'event'),false);
  for (const [name,overrides] of [
    ['autor falso',{license:{updatedBy:'owner'}}],
    ['horário arbitrário',{license:{updatedAt:now}}],
    ['revisão incorreta',{license:{revision:99}}],
    ['campos extras',{license:{admin:true}}],
    ['ação falsa',{event:{action:'reactivate'}}],
    ['alvo diferente',{event:{targetUid:'another'}}],
    ['revisão de evento diferente',{event:{revision:88}}],
    ['criação bloqueada',{license:{status:'blocked'},event:{newStatus:'blocked'}}],
  ]) await check(name,()=>change(seller,`invalid-${count}`,overrides),false);
  await check('transição sem mudança negada',()=>change(seller,'sale-target',{license:{status:'active'},event:{newStatus:'active'}}),false);
  await check('exclusão de licença negada',()=>deleteDoc(doc(seller,'licenses/sale-target')),false);
  const snap = await getDoc(doc(seller,'licenses/sale-target'));
  const lastId = snap.data().lastEventId;
  await check('edição de evento negada',()=>updateDoc(doc(seller,'licenseEvents',lastId),{action:'block'}),false);
  await check('exclusão de evento negada',()=>deleteDoc(doc(seller,'licenseEvents',lastId)),false);
  await check('evento reutilizado negado',()=>change(seller,'sale-target',{license:{lastEventId:lastId}}),false);
  const profile = {displayName:'Cliente fictício',email:'client@example.test',createdAt:serverTimestamp(),updatedAt:serverTimestamp()};
  await check('cliente cria perfil verificado',()=>setDoc(doc(client,'accessProfiles/client'),profile));
  await check('cliente atualiza nome',()=>updateDoc(doc(client,'accessProfiles/client'),{displayName:'Outro nome',updatedAt:serverTimestamp()}));
  await check('perfil com campo extra negado',()=>updateDoc(doc(client,'accessProfiles/client'),{role:'owner',updatedAt:serverTimestamp()}),false);
  await check('e-mail diferente negado',()=>updateDoc(doc(client,'accessProfiles/client'),{email:'fake@example.test',updatedAt:serverTimestamp()}),false);
  const unverified = env.authenticatedContext('unverified',{email:'unverified@example.test',email_verified:false}).firestore();
  await check('perfil sem confirmação de e-mail permitido',()=>setDoc(doc(unverified,'accessProfiles/unverified'),{...profile,email:'unverified@example.test'}));
  await check('vendedor não altera perfil alheio',()=>updateDoc(doc(seller,'accessProfiles/client'),{displayName:'Adulterado',updatedAt:serverTimestamp()}),false);
  await check('vendedor consulta próprio papel',()=>getDoc(doc(seller,'admins/seller')));
  await check('vendedor não lista administradores',()=>getDocs(collection(seller,'admins')),false);

  // Duas transações simultâneas tentam bloquear a mesma licença. Só uma gera evento.
  const race = async store => runTransaction(store,async tx => {
    const ref = doc(store,'licenses/sale-target'); const s = await tx.get(ref);
    if(s.data().status === 'blocked') return false;
    const w = writes(store,'sale-target',s.data()); tx.set(w.ref,w.license); tx.set(w.eventRef,w.event); return true;
  });
  const raceResults = await Promise.allSettled([race(seller),race(owner)]);
  assert.equal(raceResults.filter(r => r.status === 'fulfilled' && r.value === true).length,1);
  for (const result of raceResults) {
    if (result.status === 'rejected') assert.equal(result.reason.code,'permission-denied');
  }
  assert.equal((await getDoc(doc(owner,'licenses/sale-target'))).data().revision,4);
  const raceEvents = await getDocs(collection(owner,'licenseEvents'));
  assert.equal(raceEvents.docs.filter(d => d.data().targetUid === 'sale-target').length,4);
  console.log('PASS: concorrência mantém uma transição e revisão correta'); count++;
  await env.withSecurityRulesDisabled(async ctx => deleteDoc(doc(ctx.firestore(),'admins/seller')));
  await check('revogação do papel nega próxima operação',()=>change(seller,'revoked'),false);
  console.log(`RESULTADO: ${count} verificações aprovadas. Apenas demo-sip-finance local.`);
} finally { await env.cleanup(); }
