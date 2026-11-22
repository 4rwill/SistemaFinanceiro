import assert from 'node:assert/strict';
let observer,listeners=new Map(),opened=0,failOpen=false,reloads=0,firestoreLoads=0;
const root={innerHTML:'<div class="access-splash">Marca e carregamento</div>',hidden:false,querySelector:()=>null,querySelectorAll:()=>[]};
const retry = { addEventListener(_event, handler) { this.click = handler; }, focus() {} };
const form = {};
globalThis.document={getElementById:id=>id==='access-root'?root:id==='retry-data'?retry:id==='email-form'?form:null,querySelectorAll:()=>[],body:{dataset:{}}};
globalThis.location={hash:'',reload(){reloads++;}};
globalThis.window={addEventListener(){},SIP_FIREBASE:{
  settings:{salesWhatsApp:''},auth:{},provider:{},
  loadFirestore:async()=>{firestoreLoads++;},
  onAuthStateChanged:(_auth,callback)=>{observer=callback;return ()=>{};},
  reload:async()=>{},doc:(_db,collection,uid)=>({collection,uid}),
  getDoc:async()=>({exists:()=>true,data:()=>({createdAt:1})}),setDoc:async()=>{},serverTimestamp:()=>1,
  onSnapshot:(ref,_options,callback)=>{listeners.set(ref.collection,callback);return ()=>{};}
}};
const {initializeAccess}=await import('../../js/access.js');
initializeAccess({openApp:async()=>{opened++;if(failOpen)throw Error('Falha simulada');}});
await observer(null);
assert.match(root.innerHTML, /Acesse sua conta/);
assert.equal(firestoreLoads, 0);
assert.equal(opened, 0);
const user={uid:'client',email:'client@example.test',getIdToken:async()=>''};
const snapshot=(data,cache=false)=>({exists:()=>data!==null,data:()=>data,metadata:{fromCache:cache}});
await observer(user);
assert.equal(firestoreLoads, 1);
listeners.get('admins')(snapshot(null));
assert(root.innerHTML.includes('access-splash'));
listeners.get('licenses')(snapshot(null,true));
assert(root.innerHTML.includes('access-splash'));
await listeners.get('licenses')(snapshot({status:'active'}));
assert.equal(opened,1);assert.equal(root.hidden,true);
assert(!root.innerHTML.includes('Seu acesso ainda'));
await listeners.get('licenses')(snapshot({status:'blocked'}));
assert.match(root.innerHTML, /Acesso bloqueado/);
assert.equal(document.body.dataset.access, 'gate');
assert.equal(root.hidden, false);
await observer(user);
await listeners.get('licenses')(snapshot(null));
assert(root.innerHTML.includes('access-splash'));
listeners.get('admins')(snapshot(null));
assert(root.innerHTML.includes('Seu acesso ainda não está liberado'));
assert.equal(root.hidden,false);
await observer(user);
listeners.get('admins')(snapshot({role:'seller'}));
assert(root.innerHTML.includes('access-splash'));
await listeners.get('licenses')(snapshot(null));
assert(root.innerHTML.includes('Administrar acessos'));
await observer(user);
failOpen = true;
const logError = console.error;
try {
  console.error = () => {};
  await listeners.get('licenses')(snapshot({status:'active'}));
} finally {
  console.error = logError;
}
assert(root.innerHTML.includes('Não foi possível carregar seus dados'));
assert.equal(document.body.dataset.access, 'gate');
assert.equal(root.hidden, false);
await retry.click();
assert.equal(reloads, 1);
console.log('PASS: abertura sem flash de ativação, cache vazio ignorado, ordem invertida e acesso administrativo sem licença.');
