import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { readFile } from 'node:fs/promises';
import { doc, getDoc, setDoc, getDocs, collection, Timestamp, serverTimestamp, writeBatch, setLogLevel } from 'firebase/firestore';
setLogLevel('silent');
const env=await initializeTestEnvironment({projectId:'demo-sip-finance',firestore:{host:'127.0.0.1',port:8181,rules:await readFile(new URL('../production/transition.rules',import.meta.url),'utf8')}});
const client=env.authenticatedContext('legacy',{email:'legacy@example.test',email_verified:true}).firestore();
const owner=env.authenticatedContext('owner',{email:'owner@example.test',email_verified:true}).firestore();
const blocked=env.authenticatedContext('blocked').firestore();
let count=0;
async function check(name,fn,allow=true){await(allow?assertSucceeds(fn()):assertFails(fn()));console.log(`PASS: ${name}`);count++;}
try{
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async ctx=>{
    const db=ctx.firestore();
    await setDoc(doc(db,'admins/owner'),{role:'owner',createdAt:Timestamp.now(),createdBy:'bootstrap'});
    await setDoc(doc(db,'licenses/blocked'),{status:'blocked'});
  });
  await check('legado lê próprio documento sem licença',()=>getDoc(doc(client,'users/legacy')));
  await check('legado grava próprio documento sem licença',()=>setDoc(doc(client,'users/legacy'),{fictitious:true}));
  await check('legado não lê finanças alheias',()=>getDoc(doc(client,'users/other')),false);
  await check('proprietário não lê finanças alheias',()=>getDoc(doc(owner,'users/legacy')),false);
  await check('bloqueado não lê próprias finanças',()=>getDoc(doc(blocked,'users/blocked')),false);
  await check('bloqueado não grava próprias finanças',()=>setDoc(doc(blocked,'users/blocked'),{}),false);
  await check('proprietário consulta papel',()=>getDoc(doc(owner,'admins/owner')));
  await check('proprietário lista perfis',()=>getDocs(collection(owner,'accessProfiles')));
  await check('cliente não cria administrador',()=>setDoc(doc(client,'admins/legacy'),{role:'owner'}),false);
  await check('proprietário registra licença com auditoria',()=>{
    const b=writeBatch(owner),event=doc(collection(owner,'licenseEvents'));
    b.set(doc(owner,'licenses/legacy'),{status:'active',createdAt:serverTimestamp(),createdBy:'owner',updatedAt:serverTimestamp(),updatedBy:'owner',revision:1,lastEventId:event.id});
    b.set(event,{targetUid:'legacy',action:'grant',previousStatus:null,newStatus:'active',actorUid:'owner',createdAt:serverTimestamp(),revision:1});return b.commit();
  });
  await check('cliente não autoaprova licença',()=>setDoc(doc(client,'licenses/legacy'),{status:'active'}),false);
  await check('perfil próprio com e-mail verificado',()=>setDoc(doc(client,'accessProfiles/legacy'),{displayName:'Fictício',email:'legacy@example.test',createdAt:serverTimestamp(),updatedAt:serverTimestamp()}));
  console.log(`RESULTADO: ${count} verificações de transição aprovadas, somente emulador.`);
}finally{await env.cleanup();}
