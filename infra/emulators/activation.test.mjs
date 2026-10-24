import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import * as store from 'firebase/firestore';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { activationService, codeDigest, normalizeCode } from '../../js/activation-service.js';
store.setLogLevel('silent');
const env=await initializeTestEnvironment({projectId:'demo-sip-finance',firestore:{host:'127.0.0.1',port:8181,rules:await readFile(new URL('../production/activation.rules',import.meta.url),'utf8')}});
let count=0;
async function ok(name,operation){await operation();console.log(`PASS: ${name}`);count++;}
const context=(uid,verified=true)=>{
  const email=`${uid}@example.test`;
  const db=env.authenticatedContext(uid,{email,email_verified:verified}).firestore();
  const F={...store,db,auth:{currentUser:{uid,email,emailVerified:verified}}};
  return {db,api:activationService(F),uid};
};
const owner=context('owner'),seller=context('seller'),buyer=context('buyer'),other=context('other');
const ref=(c,path)=>store.doc(c.db,path);
async function seed(path,data){await env.withSecurityRulesDisabled(c=>store.setDoc(store.doc(c.firestore(),path),data));}
async function codeStatus(raw){return (await store.getDoc(ref(owner,'activationCodes/'+await codeDigest(raw)))).data().status;}
async function rejects(fn){await assert.rejects(fn);}
try{
  await env.clearFirestore();
  await seed('admins/owner',{role:'owner',createdAt:store.Timestamp.now(),createdBy:'bootstrap'});
  await seed('accessProfiles/seller',{email:'seller@example.test',displayName:'Seller',createdAt:store.Timestamp.now(),updatedAt:store.Timestamp.now()});
  await ok('proprietário adiciona vendedor',()=>assertSucceeds(store.setDoc(ref(owner,'admins/seller'),{role:'seller',createdAt:store.serverTimestamp(),createdBy:'owner'})));
  await ok('proprietário lista equipe',()=>assertSucceeds(store.getDocs(store.collection(owner.db,'admins'))));
  await ok('vendedor não lista equipe',()=>assertFails(store.getDocs(store.collection(seller.db,'admins'))));
  await ok('vendedor não cria administrador',()=>assertFails(store.setDoc(ref(seller,'admins/intruder'),{role:'seller',createdAt:store.serverTimestamp(),createdBy:'seller'})));
  await ok('proprietário não cria outro owner',()=>assertFails(store.setDoc(ref(owner,'admins/intruder'),{role:'owner',createdAt:store.serverTimestamp(),createdBy:'owner'})));
  await ok('proprietário não remove a própria conta master',()=>assertFails(store.deleteDoc(ref(owner,'admins/owner'))));
  await ok('proprietário não adiciona UID sem perfil',()=>assertFails(store.setDoc(ref(owner,'admins/missing'),{role:'seller',createdAt:store.serverTimestamp(),createdBy:'owner'})));
  let bound;
  await ok('vendedor gera código vinculado a e-mail',async()=>{bound=await seller.api.generate('BUYER@example.test');assert.equal(normalizeCode(bound).length,32);});
  await ok('código salvo apenas por hash',async()=>{const data=(await store.getDoc(ref(owner,'activationCodes/'+await codeDigest(bound)))).data();assert.equal(data.boundEmail,'buyer@example.test');assert.equal(JSON.stringify(data).includes(bound),false);});
  await ok('vendedor consulta somente próprios códigos',()=>assertSucceeds(store.getDocs(store.query(store.collection(seller.db,'activationCodes'),store.where('createdBy','==','seller')))));
  await ok('vendedor não lista todos os códigos',()=>assertFails(store.getDocs(store.collection(seller.db,'activationCodes'))));
  await ok('cliente não lista códigos',()=>assertFails(store.getDocs(store.collection(buyer.db,'activationCodes'))));
  await ok('e-mail incorreto não resgata',()=>rejects(()=>other.api.redeem(bound)));
  await ok('falha não consome o código',async()=>assert.equal(await codeStatus(bound),'available'));
  await ok('e-mail sem confirmação ativa código',async()=>{const code=await seller.api.generate('unverified@example.test');await context('unverified',false).api.redeem(code);assert.equal(await codeStatus(code),'used');});
  await ok('cliente ativa licença e auditoria atomicamente',async()=>{
    await buyer.api.redeem(bound);
    assert.equal(await codeStatus(bound),'used');
    const license=(await store.getDoc(ref(owner,'licenses/buyer'))).data();
    assert.equal(license.status,'active');assert.equal(license.createdBy,'seller');
    const event=(await store.getDoc(ref(owner,'licenseEvents/'+license.lastEventId))).data();assert.equal(event.action,'activate');assert.equal(event.actorUid,'buyer');
  });
  await ok('reutilização por outra conta negada',()=>rejects(()=>other.api.redeem(bound)));
  const extra=await seller.api.generate();
  await ok('conta já ativa não consome novo código',async()=>{await rejects(()=>buyer.api.redeem(extra));assert.equal(await codeStatus(extra),'available');});
  const cancelled=await seller.api.generate();await seller.api.cancel(await codeDigest(cancelled));
  await ok('código cancelado não pode ser usado',()=>rejects(()=>other.api.redeem(cancelled)));
  const ownerCode=await owner.api.generate();
  await ok('vendedor não cancela código alheio',()=>rejects(async()=>seller.api.cancel(await codeDigest(ownerCode))));
  await ok('cliente não gera código',()=>rejects(()=>other.api.generate()));
  await ok('alteração do e-mail do código negada',async()=>assertFails(store.updateDoc(ref(seller,'activationCodes/'+await codeDigest(extra)),{boundEmail:'other@example.test'})));
  await ok('consumo sem licença e evento negado',async()=>assertFails(store.updateDoc(ref(other,'activationCodes/'+await codeDigest(extra)),{status:'used',usedBy:'other',usedAt:store.serverTimestamp()})));
  await ok('licença fabricada por cliente negada',()=>assertFails(store.setDoc(ref(other,'licenses/other'),{status:'active',createdAt:store.serverTimestamp(),createdBy:'seller',updatedAt:store.serverTimestamp(),updatedBy:'other',revision:1,lastEventId:'fake'})));
  await seed('licenses/blocked',{status:'blocked'});
  await ok('código não reativa conta bloqueada',()=>rejects(()=>context('blocked').api.redeem(extra)));
  const raceCode=await seller.api.generate();
  await ok('duas contas disputam código: somente uma vence',async()=>{
    const results=await Promise.allSettled([context('race1').api.redeem(raceCode),context('race2').api.redeem(raceCode)]);
    assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
    const licenses=await Promise.all(['race1','race2'].map(uid=>store.getDoc(ref(owner,'licenses/'+uid))));assert.equal(licenses.filter(s=>s.exists()).length,1);
    assert.equal(await codeStatus(raceCode),'used');
  });
  const revokeCode=await seller.api.generate();
  await ok('proprietário remove vendedor',()=>assertSucceeds(store.deleteDoc(ref(owner,'admins/seller'))));
  await ok('vendedor removido não gera códigos',()=>rejects(()=>seller.api.generate()));
  await ok('código pendente de vendedor removido não ativa',()=>rejects(()=>context('afterRevoke').api.redeem(revokeCode)));
  await ok('licença já ativada não é revogada com remoção de vendedor',async()=>assert.equal((await store.getDoc(ref(buyer,'licenses/buyer'))).data().status,'active'));
  console.log(`RESULTADO: ${count} verificações de vendedores e ativação aprovadas.`);
}finally{await env.cleanup();}
