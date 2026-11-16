import assert from 'node:assert/strict';
let reads=0,writes=0,observer;
globalThis.window={SIP_FIREBASE:{db:{},auth:{},provider:{},
  doc:()=>({}),getDoc:async()=>{reads++;return {exists:()=>true,data:()=>({years:{},goals:[],cards:[]})};},
  setDoc:async()=>{writes++;},onAuthStateChanged:(_auth,callback)=>{observer=callback;return ()=>{};}}};
const model=await import('../../js/model.js');
model.startAuthObserver(async()=>{});
await observer({uid:'fictitious'});
await assert.rejects(()=>model.loadDataCloud(),/não autorizado/);
await assert.rejects(()=>model.saveData(),/não autorizado/);
assert.equal(reads,0);assert.equal(writes,0);
model.beginDemo();await model.saveData();
assert.equal(reads,0);assert.equal(writes,0);
assert.equal(model.db.cards.length,5);assert.equal(model.db.goals.length,1);
model.db.goals[0].name='Alterado';model.beginDemo();
assert.equal(model.db.goals[0].name,'Reserva de emergência');
model.resetMemory();assert.deepEqual(model.db.cards,[]);
model.setSessionAccess(true);await model.loadDataCloud();await model.saveData();
assert.equal(reads,1);assert.equal(writes,1);
model.setSessionAccess(false);await assert.rejects(()=>model.saveData(),/não autorizado/);
assert.equal(writes,1);
console.log('PASS: modelo nega acesso sem licença, isola demonstração, reinicia dados e só persiste sessão autorizada.');
