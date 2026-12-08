import assert from 'node:assert/strict';
import { buildInstallments } from '../../js/installments.js';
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

// O próximo ano fica disponível sem lançamento e sem criar um registro só por listar.
model.setDb({ years: {}, goals: [], cards: [] });
assert.deepEqual(model.getAvailableYears(new Date(2026, 11, 8)), [2026, 2027]);
assert.deepEqual(model.getAvailableYears(new Date(2027, 0, 1)), [2027, 2028]);
assert.deepEqual(Object.keys(model.db.years), []);
model.setSelectedYear(2027);
assert.equal(model.getMonths().janeiro.income.length, 0);
assert.equal(writes, 1);

model.setSelectedYear(2024);
model.setSelectedYear(2028);
const card = { id: 'c', closing: 20 };
const date = '2028-12-22';
model.getMonths().dezembro.variable.push({ val: 90, method: card.id, date, installments: buildInstallments(90, 3, date, card) });
assert.deepEqual(model.getAvailableYears(new Date(2026, 11, 8)), [2024, 2026, 2027, 2028, 2029]);

console.log('PASS: modelo nega acesso sem licença, isola demonstração, reinicia dados e só persiste sessão autorizada.');
