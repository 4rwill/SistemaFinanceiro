import { activationService } from './activation-service.js';

export async function renderSales({F,role,user,container,profiles,escape:esc,run}) {
  const service=activationService(F);
  const buttons=(id,text)=>`<button id="${id}" type="button">${text}</button>`;
  container.innerHTML=`<section class="sales-panel"><div class="admin-section-heading"><h2>Códigos de ativação</h2></div><p class="admin-caption">Entregue um código ao comprador após confirmar a venda. Cada código ativa apenas uma conta, sem vencimento.</p>
    <form id="generate-code-form" class="admin-filters"><label class="admin-search-field">E-mail do comprador (opcional)<input id="code-bound-email" type="email" placeholder="Deixe vazio para não vincular" autocomplete="off"></label><button class="primary" type="submit">Gerar código</button></form>
    <div id="generated-code" aria-live="polite"></div><p id="sales-feedback" class="access-feedback" role="status"></p><div id="codes-list"></div></section>
    ${role==='owner'?`<section class="sales-panel"><h2>Equipe de vendas</h2><p class="admin-caption">Escolha uma conta cadastrada. Somente o proprietário pode adicionar ou remover vendedores. Ao remover um vendedor, códigos dele ainda não utilizados deixam de ativar contas; licenças já ativadas permanecem.</p><form id="seller-form" class="admin-filters"><div class="admin-search-field"><label for="seller-search">E-mail do vendedor</label><input id="seller-search" type="search" placeholder="Digite pelo menos 3 caracteres do e-mail" autocomplete="off" aria-describedby="seller-search-status"><p id="seller-search-status" class="admin-caption" role="status">Busque uma conta cadastrada e selecione o resultado.</p><div id="seller-results" class="seller-results"></div></div><button id="add-seller" type="submit" disabled>Adicionar vendedor</button></form><div id="sellers-list"></div></section>`:''}`;
  const feedback=text=>{if(container.isConnected)container.querySelector('#sales-feedback').textContent=text;};
  const task=fn=>run(async()=>{try{await fn();}catch(e){console.error(e);feedback(e.code==='permission-denied'?'Sua conta não tem permissão para esta operação ou as regras novas ainda não foram publicadas.':e.message);}});
  let selectedSeller=null, administrativeUids=new Set(), sellersLoaded=false;
  function searchSellers(){
    if(role!=='owner')return;
    const input=container.querySelector('#seller-search');
    const status=container.querySelector('#seller-search-status');
    const results=container.querySelector('#seller-results');
    selectedSeller=null;container.querySelector('#add-seller').disabled=true;results.replaceChildren();
    const term=input.value.trim().toLowerCase();
    if(term.length<3){status.textContent='Digite pelo menos 3 caracteres para buscar uma conta.';return;}
    if(!sellersLoaded){status.textContent='Aguarde o carregamento da equipe.';return;}
    const matches=profiles.filter(p=>p.uid!==user.uid&&!administrativeUids.has(p.uid)&&p.email?.toLowerCase().includes(term));
    status.textContent=matches.length?`${matches.length} conta(s) encontrada(s). Selecione abaixo.${matches.length>5?' Mostrando 5; refine a busca.':''}`:'Nenhuma conta disponível para adicionar com esse e-mail.';
    results.innerHTML=matches.slice(0,5).map(p=>`<button type="button" data-seller-result="${esc(p.uid)}">${esc(p.email)}</button>`).join('');
    results.querySelectorAll('[data-seller-result]').forEach(button=>button.onclick=()=>{
      selectedSeller=matches.find(p=>p.uid===button.dataset.sellerResult);
      input.value=selectedSeller.email;results.replaceChildren();status.textContent=`Conta selecionada: ${selectedSeller.email}`;
      container.querySelector('#add-seller').disabled=false;
    });
  }
  if(role==='owner')container.querySelector('#seller-search').oninput=searchSellers;
  container.querySelector('#generate-code-form').onsubmit=e=>{e.preventDefault();task(async()=>{
    const code=await service.generate(container.querySelector('#code-bound-email').value);
    const generated=container.querySelector('#generated-code');
    generated.innerHTML=`<label>Código gerado<input id="code-value" readonly value="${esc(code)}"></label>${buttons('copy-code','Copiar código')}<p class="admin-caption">Copie agora. Por segurança, o código completo não fica salvo para consulta; se perder, cancele e gere outro.</p>`;
    generated.querySelector('#copy-code').onclick=()=>task(async()=>{await navigator.clipboard.writeText(code);feedback('Código copiado.');});
    feedback('Código criado. Compartilhe apenas com o comprador.');await loadCodes();
  });};
  async function loadCodes(){
    const query=role==='owner'?F.collection(F.db,'activationCodes'):F.query(F.collection(F.db,'activationCodes'),F.where('createdBy','==',user.uid));
    const snapshot=await F.getDocs(query);if(!container.isConnected)return;
    const rows=snapshot.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>(b.createdAt?.toMillis()||0)-(a.createdAt?.toMillis()||0));
    const list=container.querySelector('#codes-list');
    list.innerHTML=rows.length?`<div class="admin-table-wrap"><table><thead><tr><th>Código / comprador</th><th>Status</th><th>Ação</th></tr></thead><tbody>${rows.map(c=>`<tr><td data-label="Código / comprador"><strong>Referência ${esc(c.id.slice(0,10))}</strong><br>${esc(c.boundEmail||'Sem vínculo de e-mail')}<br><small>Gerado ${esc(c.createdAt?.toDate().toLocaleString('pt-BR')||'')}<br>Por ${esc(c.createdBy)}${c.usedBy?`<br>Usado por ${esc(c.usedBy)}`:''}</small></td><td data-label="Status"><span class="license-badge ${c.status==='available'?'pending':c.status==='used'?'active':'blocked'}">${c.status==='available'?'Disponível':c.status==='used'?'Utilizado':'Cancelado'}</span></td><td data-label="Ação">${c.status==='available'?`<button data-cancel-code="${esc(c.id)}">Cancelar código</button>`:'—'}</td></tr>`).join('')}</tbody></table></div>`:'<p>Nenhum código gerado ainda.</p>';
    list.querySelectorAll('[data-cancel-code]').forEach(button=>button.onclick=()=>{
      const id=button.dataset.cancelCode;button.textContent='Confirmar cancelamento';
      button.onclick=()=>task(async()=>{await service.cancel(id);feedback('Código cancelado.');await loadCodes();});
    });
  }
  async function loadSellers(){
    if(role!=='owner')return;
    const snapshot=await F.getDocs(F.collection(F.db,'admins'));if(!container.isConnected)return;
    const list=container.querySelector('#sellers-list');
    administrativeUids=new Set(snapshot.docs.map(d=>d.id));sellersLoaded=true;searchSellers();
    const sellers=snapshot.docs.filter(d=>d.data().role==='seller');
    list.innerHTML=sellers.map(d=>`<div class="seller-row"><span>${esc(profiles.find(p=>p.uid===d.id)?.email||d.id)}</span><button data-remove-seller="${esc(d.id)}">Remover vendedor</button></div>`).join('')||'<p>Nenhum vendedor cadastrado.</p>';
    list.querySelectorAll('[data-remove-seller]').forEach(button=>button.onclick=()=>{
      const uid=button.dataset.removeSeller;button.textContent='Confirmar remoção';
      button.onclick=()=>task(async()=>{await F.deleteDoc(F.doc(F.db,'admins',uid));feedback('Permissão de vendedor removida.');await loadSellers();});
    });
  }
  if(role==='owner')container.querySelector('#seller-form').onsubmit=e=>{e.preventDefault();task(async()=>{
    const uid=selectedSeller?.uid;if(!uid||administrativeUids.has(uid))throw Error('Busque o e-mail e selecione uma conta disponível.');
    await F.setDoc(F.doc(F.db,'admins',uid),{role:'seller',createdAt:F.serverTimestamp(),createdBy:user.uid});
    container.querySelector('#seller-search').value='';feedback('Conta adicionada como vendedor.');await loadSellers();
  });};
  try{await Promise.all([loadCodes(),loadSellers()]);}catch(e){console.error(e);feedback('Códigos e equipe aguardam as novas regras de permissão.');}
}
