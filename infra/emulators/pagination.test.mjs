import assert from 'node:assert/strict';
import { paginate } from '../../js/pagination.js';

const rows=Array.from({length:400},(_,index)=>({id:index+1,desc:`Lançamento ${index+1}`,val:1,cat:index<20?'A':'B',date:'2026-10-24'}));
assert.equal(paginate(rows).items.length,20);
assert.deepEqual([paginate(rows,20).start,paginate(rows,20).end,paginate(rows,20).pages],[381,400,20]);
assert.equal(paginate([],99).page,1);
assert.equal(paginate(rows.slice(0,380),20).page,19);

// DOM mínimo para conferir o render real, índices das ações e navegação.
const elements=new Map();
class Element {
  children=[];buttons=[];textContent='';innerText='';
  set innerHTML(value){this.html=value;this.children=[];this.buttons=[...value.matchAll(/data-page-direction="(-?1)" ([^>]+)/g)].map(m=>({dataset:{pageDirection:m[1]},disabled:m[2].includes('disabled'),focus(){}}));}
  get innerHTML(){return this.html||'';}
  appendChild(child){this.children.push(child);}
  setAttribute(){}
  closest(){return {after:element=>elements.set(element.id,element),scrollIntoView(){}};}
  querySelectorAll(){return this.buttons;}
  querySelector(){return null;}
}
globalThis.document={getElementById:id=>elements.get(id),createElement:()=>new Element()};
globalThis.localStorage={getItem:()=> 'false'};
globalThis.window={SIP_FIREBASE:{}};
const model=await import('../../js/model.js');
const view=await import('../../js/view.js');
const month='outubro';
for(const type of ['fixed','variable','income']){
  elements.set(`tbody-${type}`,new Element());
  elements.set(`total-${type}`,new Element());
  model.getMonths()[month][type]=rows.map(row=>({...row}));
  const state={filter:'all',sortCol:'val',sortAsc:true};
  view.renderTableRows(month,type,state);
  const tbody=elements.get(`tbody-${type}`);
  const controls=elements.get(`pagination-${type}`);
  assert.equal(tbody.children.length,20);
  assert.equal(elements.get(`total-${type}`).innerText,view.formatBRL(400));
  controls.buttons.find(b=>b.dataset.pageDirection==='1').onclick();
  assert.equal(tbody.children[0].id,'row-21');
  assert.match(tbody.children[0].innerHTML,new RegExp(`delRow\\('${month}', '${type}', 20\\)`));
  assert.equal(elements.get(`total-${type}`).innerText,view.formatBRL(400));
  const remaining = model.getMonths()[month][type].splice(20);
  view.renderTableRows(month, type, state);
  assert.equal(tbody.children[0].id, 'row-1');
  model.getMonths()[month][type].push(...remaining);
  view.renderTableRows(month, type, state);
  assert.equal(tbody.children[0].id, 'row-21', 'Restaura a página solicitada após desfazer a exclusão');
  if(type!=='income'){
    if(type==='fixed')state.filterFixed='A';else state.filter='A';
    view.renderTableRows(month,type,state);
    assert.equal(tbody.children[0].id,'row-1');
    assert.equal(tbody.children.length,20);
    assert.equal(elements.get(`total-${type}`).innerText,view.formatBRL(20));
  }
}
console.log('PASS: 400 itens, limites de página, três listas, totais completos, índices de exclusão e reinício ao filtrar.');
