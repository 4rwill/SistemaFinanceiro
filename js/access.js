import { closeDialog } from './modal.js';
import { startAuthObserver, setSessionAccess, resetMemory, beginDemo, getSessionRevision } from './model.js';
const F = window.SIP_FIREBASE;
const root = document.getElementById('access-root');
const splashMarkup=root.innerHTML;
function loadingScreen(){root.hidden=false;root.innerHTML=splashMarkup;}
let licenseStop, roleStop, session = 0, user = null, role = null, loaded = false, opening = false;
let callbacks, mode = 'gate', clientsExpanded = false, activityExpanded = true;
let signupProfileReady=null;
function readName(id){
  const name=document.getElementById(id).value.trim().replace(/\s+/g,' ');
  if(!name||name.length>120)throw Error('Informe seu nome com até 120 caracteres.');
  return name;
}
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const button = (id, title, primary = false) => `<button id="${id}" class="${primary ? 'primary' : ''}">${title}</button>`;
function bind(id, fn) { document.getElementById(id)?.addEventListener('click', () => action(fn)); }
function message(text) { const el = document.getElementById('access-feedback'); if(el) el.textContent = text; }
const errors = {
  'auth/invalid-credential':'E-mail ou senha inválidos.', 'auth/invalid-login-credentials':'E-mail ou senha inválidos.',
  'auth/wrong-password':'E-mail ou senha inválidos.', 'auth/user-not-found':'E-mail ou senha inválidos.',
  'auth/email-already-in-use':'Este e-mail já tem uma conta. Entre com o método usado antes; associe uma senha depois de entrar.',
  'auth/weak-password':'Use uma senha com pelo menos 6 caracteres.', 'auth/invalid-email':'Confira o e-mail informado.',
  'auth/popup-closed-by-user':'A janela de login foi fechada.', 'auth/network-request-failed':'Confira sua conexão ou se os emuladores estão em execução.',
  'auth/requires-recent-login':'Entre novamente para concluir esta alteração.', 'auth/too-many-requests':'Muitas tentativas. Aguarde e tente novamente.',
};
async function action(fn) {
  const buttons = [...root.querySelectorAll('button')]; buttons.forEach(b=>b.disabled=true);
  try { await fn(); } catch(e) { console.error(e); message(errors[e.code] || e.message || 'Não foi possível concluir. Tente novamente.'); }
  finally { buttons.forEach(b=>b.disabled=false); }
}
function enablePasswordVisibility() {
  root.querySelectorAll('input[type="password"]').forEach(input=>{
    const wrapper=document.createElement('div');wrapper.className='password-field';
    input.before(wrapper);wrapper.append(input);
    const toggle=document.createElement('button');toggle.type='button';toggle.className='password-toggle';
    toggle.setAttribute('aria-controls',input.id);toggle.setAttribute('aria-pressed','false');
    const update=visible=>{
      const label=visible?'Ocultar senha':'Mostrar senha';
      toggle.setAttribute('aria-label',label);toggle.title=label;
      toggle.innerHTML=`<i class="fas ${visible?'fa-eye-slash':'fa-eye'}" aria-hidden="true"></i>`;
    };
    update(false);
    toggle.onclick=()=>{
      const visible=input.type==='password';input.type=visible?'text':'password';
      toggle.setAttribute('aria-pressed',String(visible));update(visible);
    };
    wrapper.append(toggle);
  });
}
function show(title, body, layout = '') {
  root.hidden = false;
  root.innerHTML = `<div class="access-layout ${layout}">${layout === 'welcome-layout' ? `<section class="access-intro" aria-label="Sobre o S.I.P Finance"><div class="intro-brand">S.I.P FINANCE</div><span class="intro-tag">Seu espaço financeiro</span><h2>Clareza para cuidar do que importa.</h2><p>Acompanhe suas finanças, organize o mês e planeje seus próximos objetivos em um só lugar.</p><div class="intro-features"><div><strong>Panorama financeiro</strong><span>Receitas, despesas e saldo em uma visão geral.</span></div><div><strong>Organização do mês</strong><span>Movimentações, cartões e metas sempre à mão.</span></div><div><strong>Acesso em qualquer tela</strong><span>Praticidade no celular, espaço para gerir no computador.</span></div></div><p class="intro-footnote">${F.realLocal?'Entre com sua conta para continuar de onde parou.':'Conheça o sistema pela demonstração, sem usar seus dados reais.'}</p></section>` : ''}<div class="access-card"><h1>S.I.P Finance</h1><h2>${esc(title)}</h2>${body}<p class="access-feedback" id="access-feedback" role="status" aria-live="polite"></p></div></div>`;
  enablePasswordVisibility();
}
function sales() {
  const phone = F.settings.salesWhatsApp;
  return /^\d{10,15}$/.test(phone) ? `<a class="primary" target="_blank" rel="noopener" href="https://wa.me/${phone}?text=${encodeURIComponent(F.settings.salesMessage)}">Falar com o vendedor</a>` : '<p>Contato de vendas em configuração. Fale com a pessoa que lhe apresentou o sistema.</p>';
}
function guard() { document.body.dataset.access='gate'; setSessionAccess(false); document.querySelectorAll('.modal-overlay').forEach(e=>closeDialog(e, false)); }
function clearTools() { document.querySelectorAll('.session-actions').forEach(el=>el.remove()); }
function tools(demo = false) {
  clearTools();
  const closeMenu=()=>{
    if(document.getElementById('mobile-menu-overlay')?.classList.contains('open')) window.closeMobileMenu?.();
  };
  for(const prefix of ['sidebar','mobile']) {
    const profile=document.getElementById(`${prefix}-user-info`);
    if(!profile)continue;
    profile.style.display='flex';
    profile.classList.add('account-profile');
    profile.setAttribute('role','button');profile.tabIndex=0;
    profile.setAttribute('aria-label',demo?'Sair da demonstração':'Minha conta');
    profile.title=demo?'Sair da demonstração':'Minha conta';
    if(demo) {
      document.getElementById(`${prefix}-user-name`).textContent='Demonstração';
      document.getElementById(`${prefix}-user-email`).textContent='Dados fictícios · sair da prévia';
    }
    profile.onclick=()=>{closeMenu();demo?location.assign(location.pathname):account();};
    profile.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();profile.click();}};
    const actions=document.createElement('div');actions.className='session-actions';
    actions.innerHTML=`${role?`<button type="button" class="session-admin"><i class="fas fa-user-shield" aria-hidden="true"></i> Administrar acessos</button>`:''}${demo?`<button type="button" class="session-reset"><i class="fas fa-redo" aria-hidden="true"></i> Reiniciar prévia</button>`:''}`;
    profile.after(actions);
    actions.querySelector('.session-admin')?.addEventListener('click',()=>{closeMenu();action(admin);});
    actions.querySelector('.session-reset')?.addEventListener('click',()=>action(async()=>{
      closeMenu();beginDemo();
      await callbacks.openDemo(getSessionRevision());
      if(mode==='demo')tools(true);
    }));
  }
}
function welcome() {
  mode='gate'; clearTools();
  show('Acesse sua conta', `<p>${F.realLocal?'Entre com sua conta real. As alterações serão salvas no Firebase sip-finance.':'Entre para acessar sua conta ou experimente com dados fictícios.'}</p>${F.local?'<p>Modo local: use as contas de teste descritas no guia.</p>':''}
    ${button('google','Entrar com Google',true)}
    <form id="email-form"><label for="access-email">E-mail</label><input id="access-email" type="email" autocomplete="email" required>
    <label for="access-password">Senha</label><input id="access-password" type="password" autocomplete="current-password" minlength="6" required>
    <button class="primary" type="submit">Entrar com e-mail</button></form>
    <div class="auth-secondary-actions">${button('signup','Criar conta')}${button('recover','Recuperar senha')}</div>
    <hr><p>Criar uma conta não libera automaticamente o uso completo.</p>${F.realLocal?'':button('preview','Experimentar demonstração')}${sales()}`, 'welcome-layout');
  bind('google',()=>F.signInWithPopup(F.auth,F.provider));
  document.getElementById('email-form').onsubmit=e=>{e.preventDefault();action(()=>F.signInWithEmailAndPassword(F.auth,email(),password()));};
  bind('signup',()=>navigateAuth('signup',email()));
  bind('recover',()=>navigateAuth('recover',email()));
  bind('preview',demo);
}
function navigateAuth(screen, prefill = '') {
  history.pushState(null, '', `#${screen}`);
  renderAuth(screen, prefill);
}
function renderAuth(screen = location.hash.slice(1), prefill = '') {
  if (screen === 'signup') signupScreen(prefill);
  else if (screen === 'recover') recoveryScreen(prefill);
  else { welcome(); if(prefill) document.getElementById('access-email').value=prefill; }
  const heading = root.querySelector('.access-card h2');
  if (heading) { heading.tabIndex = -1; heading.focus({ preventScroll: true }); }
  root.scrollTop = 0;
}
window.addEventListener('popstate', () => {
  if (!user && mode !== 'demo') renderAuth();
});
function signupScreen(prefill = '') {
  mode='gate'; clearTools();
  show('Crie sua conta', `<p>Informe seu nome, cadastre seu e-mail e escolha uma senha para começar.</p>
    <form id="signup-form" class="auth-form">
      <label for="signup-name">Nome</label><input id="signup-name" type="text" autocomplete="name" maxlength="120" required>
      <label for="signup-email">E-mail</label><input id="signup-email" type="email" autocomplete="email" value="${esc(prefill)}" required>
      <label for="signup-password">Senha</label><input id="signup-password" type="password" autocomplete="new-password" minlength="6" aria-describedby="password-hint" required>
      <p class="auth-hint" id="password-hint">Use pelo menos 6 caracteres.</p>
      <label for="signup-confirm">Confirmar senha</label><input id="signup-confirm" type="password" autocomplete="new-password" minlength="6" required>
      <button type="submit" class="primary">Criar minha conta</button>
    </form><p class="auth-note">O acesso completo será liberado pelo vendedor ou pelo seu código após a confirmação da compra.</p>
    ${button('auth-back','Já tenho conta · Entrar')}`, 'welcome-layout');
  document.getElementById('signup-form').onsubmit = event => {
    event.preventDefault();
    action(async () => {
      const value = document.getElementById('signup-password').value;
      if (value !== document.getElementById('signup-confirm').value) throw Error('As senhas não coincidem. Confira a confirmação.');
      const address = document.getElementById('signup-email').value.trim();
      const name=readName('signup-name');
      let resolveProfile;
      signupProfileReady=new Promise(resolve=>{resolveProfile=resolve;});
      try {
        const result = await F.createUserWithEmailAndPassword(F.auth, address, value);
        try{await F.updateProfile(result.user,{displayName:name});}
        catch{throw Error('Sua conta foi criada, mas o nome não foi salvo. Atualize o nome em Minha conta.');}
      } finally {resolveProfile();signupProfileReady=null;}
      message('Conta criada. Aguarde a liberação do vendedor ou use seu código de ativação.');
    });
  };
  bind('auth-back',()=>navigateAuth('login',document.getElementById('signup-email').value.trim()));
}
function recoveryScreen(prefill = '') {
  mode='gate'; clearTools();
  const phone=F.settings.salesWhatsApp;
  const contact=/^\d{10,15}$/.test(phone)?`<a class="primary" target="_blank" rel="noopener" href="https://wa.me/${phone}?text=${encodeURIComponent('Olá! Preciso de ajuda para recuperar o acesso à minha conta no S.I.P Finance.')}">Falar com o vendedor</a>`:'<p>Entre em contato com a pessoa que vendeu o sistema para solicitar ajuda com seu acesso.</p>';
  show('Precisa recuperar o acesso?', `<p>Fale com o vendedor para receber ajuda na recuperação da sua conta.</p>${contact}
    <p class="auth-note">Informe o e-mail cadastrado ao vendedor. Se você entra pelo Google, use a opção Entrar com Google na tela de login.</p>
    ${button('auth-back','Voltar para o login')}`, 'welcome-layout');
  bind('auth-back',()=>navigateAuth('login',prefill));
}

const email=()=>document.getElementById('access-email')?.value.trim();
const password=()=>document.getElementById('access-password')?.value;
async function syncProfile(account) {
  const freshIdentity = Promise.resolve(signupProfileReady).then(async () => {
    await F.reload(account);
    await account.getIdToken(true);
  });
  await Promise.all([F.loadFirestore(), freshIdentity]);
  if(account!==user)return;
  const ref=F.doc(F.db,'accessProfiles',account.uid);
  const saved=(await F.getDoc(ref)).data();
  if(account!==user)return;
  const displayName=(account.displayName || account.email?.split('@')[0] || 'Cliente').slice(0,120);
  if(saved?.displayName===displayName && saved.email===account.email)return;
  await F.setDoc(ref,{ displayName, email:account.email,
    createdAt:saved?.createdAt??F.serverTimestamp(), updatedAt:F.serverTimestamp() });
}
function waiting(status, error = false) {
  if(mode==='admin'||mode==='activation') return;
  guard(); clearTools();
  show(error?'Não foi possível verificar seu acesso':status==='blocked'?'Acesso bloqueado':'Seu acesso ainda não está liberado',
    `<p>${esc(user?.email)}</p><p>${error?'Confira a conexão e tente novamente.':'Após confirmar sua compra, o vendedor poderá liberar esta conta.'}</p>${error?'':sales()}
    ${status!=='blocked'&&!error?button('activate-access','Tenho um código de ativação',true):''}${button('retry','Verificar novamente')}${role?button('admin','Administrar acessos',true):''}${button('account','Minha conta')}${button('exit','Entrar com outra conta')}${F.realLocal?'':button('preview','Ver demonstração')}`);
  bind('activate-access',activationScreen); bind('retry',()=>location.reload()); bind('exit',logout); bind('account',account); bind('admin',admin); bind('preview',demo);
}
function dataLoadFailure() {
  guard();
  clearTools();
  show('Não foi possível carregar seus dados',
    `<p role="alert">Confira a conexão e tente novamente para abrir sua conta.</p>
    ${button('retry-data', 'Tentar novamente', true)}${button('exit', 'Entrar com outra conta')}`);
  bind('retry-data', () => location.reload());
  bind('exit', logout);
  document.getElementById('retry-data')?.focus();
}
function activationScreen() {
  mode='activation';
  show('Ative seu acesso', `<p>Informe o código recebido do vendedor. Ele será vinculado à conta <strong>${esc(user?.email)}</strong>.</p>
    <form id="activation-form" class="auth-form"><label for="activation-code">Código de ativação</label><input id="activation-code" type="text" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="XXXXXXXX-XXXXXXXX-XXXXXXXX-XXXXXXXX" required>
    <button class="primary" type="submit">Ativar acesso</button></form><p class="auth-note">O código só pode ser usado uma vez. Verifique se entrou com o e-mail correto antes de ativar.</p>${button('activation-account','Minha conta')}${button('activation-back','Voltar')}`);
  document.getElementById('activation-form').onsubmit=event=>{event.preventDefault();action(async()=>{
    const account=user;
    const code=document.getElementById('activation-code').value;
    const { activationService } = await import('./activation-service.js');
    if(account!==user)return;
    await activationService(F).redeem(code);
    message('Acesso ativado. Abrindo seu sistema…');
  });};
  bind('activation-back',()=>location.reload());bind('activation-account',account);
}
async function logout() { await F.signOut(F.auth); location.reload(); }
async function demo() {
  const token=++session;
  licenseStop?.(); roleStop?.(); guard(); beginDemo(); mode='demo';
  try {
    await callbacks.openDemo(getSessionRevision());
    if(token!==session)return;
    root.hidden=true; document.body.dataset.access='app'; tools(true);
  } catch(error) {
    if(token!==session)return;
    console.error(error);
    guard();resetMemory();mode='gate';
    if(!document.getElementById('access-feedback'))renderAuth('login');
    message('Não foi possível abrir a demonstração. Confira a conexão e tente novamente.');
  }
}
function account() {
  root.hidden=false;
  show('Minha conta',`<p>${esc(user?.email)}</p>
    <form id="profile-form" class="auth-form"><label for="profile-name">Nome</label><input id="profile-name" type="text" autocomplete="name" maxlength="120" value="${esc(user?.displayName||'')}" required><button type="submit">Salvar nome</button></form>
    <label for="new-password">Associar senha à conta atual</label><input id="new-password" type="password" minlength="6" autocomplete="new-password" placeholder="No mínimo 6 caracteres">
    ${button('link-password','Definir senha')}${button('back','Voltar')}${button('exit','Sair da conta')}`);
  document.getElementById('profile-form').onsubmit=event=>{event.preventDefault();action(async()=>{
    const name=readName('profile-name');
    const account=user;
    await F.updateProfile(account,{displayName:name});await syncProfile(account);
    if(account!==user)return;
    for(const prefix of ['sidebar','mobile']){const label=document.getElementById(`${prefix}-user-name`);if(label)label.textContent=name;}
    message('Nome atualizado.');
  });};
  bind('link-password',async()=>{
    const value=document.getElementById('new-password').value;
    if(value.length<6) throw Error('Use pelo menos 6 caracteres.');
    if(user.providerData.some(p=>p.providerId==='password')) await F.updatePassword(user,value);
    else await F.linkWithCredential(user,F.EmailAuthProvider.credential(user.email,value));
    message('Senha definida na mesma conta. Seus dados e sua licença foram preservados.');
  });
  bind('back',()=>{if(loaded){root.hidden=true;mode='app';tools();}else location.reload();}); bind('exit',logout);
}
async function admin() {
  if(!role) throw Error('Acesso administrativo indisponível.');
  mode='admin'; root.hidden=false;
  root.innerHTML=`<div class="admin-shell"><header class="admin-header"><div><span class="admin-eyebrow">S.I.P FINANCE · GESTÃO</span><h1>Administração de acessos</h1><p>Gerencie clientes, liberações e bloqueios.</p></div><div class="admin-header-actions">${button('admin-back','Voltar ao sistema')}${button('admin-refresh','Atualizar')}${button('admin-logout','Sair')}</div></header><div id="admin-summary" class="admin-summary" aria-label="Resumo de clientes"></div><p id="access-feedback" class="access-feedback" role="status" aria-live="polite"></p><div class="admin-workspace"><section class="admin-customers" aria-labelledby="customers-title"><div class="admin-section-heading"><h2 id="customers-title">Clientes</h2><span id="admin-count"></span></div><div class="admin-filters"><label class="admin-search-field">Buscar cliente<input class="admin-search" id="admin-search" placeholder="Nome, e-mail ou UID" aria-label="Buscar clientes"></label><label>Status<select id="admin-status"><option value="all">Todos os status</option><option value="active">Liberados</option><option value="pending">Pendentes</option><option value="blocked">Bloqueados</option></select></label></div><div id="admin-list"></div></section><aside class="admin-activity" aria-labelledby="history-title"><h2 id="history-title">Atividade recente</h2><p class="admin-caption">Últimas 30 alterações de acesso.</p><div id="admin-history"></div></aside></div><div id="sales-panel-root"></div></div>`;
  const customers=root.querySelector('.admin-customers');
  const primaryColumn=document.createElement('div');primaryColumn.className='admin-primary';
  primaryColumn.append(customers,root.querySelector('#sales-panel-root'));
  root.querySelector('.admin-workspace').prepend(primaryColumn);
  const customerHeading=customers.querySelector('.admin-section-heading');
  const customerDetails=document.createElement('details');customerDetails.className='customer-details';
  customerDetails.open=clientsExpanded;
  const customerSummary=document.createElement('summary');customerSummary.className='customer-summary';
  customerSummary.append(customerHeading);
  const customerToggle=document.createElement('span');customerToggle.className='customer-toggle';
  const updateCustomerToggle=()=>{customerToggle.textContent=customerDetails.open?'Recolher lista':'Expandir lista';};
  updateCustomerToggle();customerSummary.append(customerToggle);customerDetails.append(customerSummary);
  customerDetails.append(customers.querySelector('.admin-filters'),customers.querySelector('#admin-list'));
  customerDetails.ontoggle=()=>{clientsExpanded=customerDetails.open;updateCustomerToggle();};
  customers.append(customerDetails);
  const activity=root.querySelector('.admin-activity');
  const activityDetails=document.createElement('details');activityDetails.className='activity-details';
  activityDetails.open=activityExpanded;
  const activitySummary=document.createElement('summary');activitySummary.className='customer-summary';
  activitySummary.append(activity.querySelector('#history-title'));
  const activityToggle=document.createElement('span');activityToggle.className='customer-toggle';
  const updateActivityToggle=()=>{activityToggle.textContent=activityDetails.open?'Recolher':'Expandir';};
  updateActivityToggle();activitySummary.append(activityToggle);activityDetails.append(activitySummary);
  activityDetails.append(activity.querySelector('p'),activity.querySelector('#admin-history'));
  activityDetails.ontoggle=()=>{activityExpanded=activityDetails.open;updateActivityToggle();};
  activity.append(activityDetails);
  bind('admin-back',()=>location.reload()); bind('admin-refresh',admin); bind('admin-logout',logout);
  const token=session;
  const [profiles,licenses,events]=await Promise.all([
    F.getDocs(F.collection(F.db,'accessProfiles')),F.getDocs(F.collection(F.db,'licenses')),
    F.getDocs(F.query(F.collection(F.db,'licenseEvents'),F.orderBy('createdAt','desc'),F.limit(30)))]);
  if(token!==session || mode!=='admin') return;
  const rows=new Map(); profiles.forEach(d=>rows.set(d.id,{uid:d.id,...d.data()}));
  licenses.forEach(d=>rows.set(d.id,{...(rows.get(d.id)||{uid:d.id}),...d.data()}));
  const clients = [...rows.values()];
  const container=document.getElementById('sales-panel-root');
  import('./sales-panel.js').then(({renderSales})=>{
    if(container.isConnected) return renderSales({F,role,user,container,profiles:clients,escape:esc,run:action});
  }).catch(console.error);
  if(token!==session||mode!=='admin')return;
  const totals = [ ['Clientes', clients.length], ['Liberados', clients.filter(r=>r.status==='active').length], ['Pendentes', clients.filter(r=>!r.status).length], ['Bloqueados', clients.filter(r=>r.status==='blocked').length] ];
  document.getElementById('admin-summary').innerHTML=totals.map(([label,value])=>`<div class="admin-metric"><span>${label}</span><strong>${value}</strong></div>`).join('');
  const render=()=>{
    const term=document.getElementById('admin-search').value.toLowerCase();
    const filter=document.getElementById('admin-status').value;
    const list=clients.filter(r=>(filter==='all'||(r.status||'pending')===filter)&&`${r.email||''} ${r.displayName||''} ${r.uid}`.toLowerCase().includes(term));
    document.getElementById('admin-count').textContent=`${list.length} de ${clients.length}`;
    document.getElementById('admin-list').innerHTML=`<div class="admin-table-wrap"><table><thead><tr><th>Cliente</th><th>Status</th><th>Ação</th></tr></thead><tbody>${list.map(r=>`<tr><td data-label="Cliente">${esc(r.displayName||'Conta')}<br>${esc(r.email||'')}<br><small>${esc(r.uid)}</small></td><td data-label="Status"><span class="license-badge ${r.status==='active'?'active':r.status==='blocked'?'blocked':'pending'}">${r.status==='active'?'Liberado':r.status==='blocked'?'Bloqueado':'Pendente'}</span></td><td data-label="Ação"><div class="client-actions"><button data-uid="${esc(r.uid)}" data-status="${r.status==='active'?'blocked':'active'}">${r.status==='active'?'Bloquear':r.status==='blocked'?'Reativar':'Liberar'}</button><button type="button" data-reset-uid="${esc(r.uid)}">Redefinir senha</button></div></td></tr>`).join('')}</tbody></table>${list.length?'':'<p>Nenhuma conta encontrada. O cliente deve criar uma conta ou entrar no sistema primeiro.</p>'}</div>`;
    root.querySelectorAll('[data-uid]').forEach(b=>b.onclick=()=>{
      const uid=b.dataset.uid,status=b.dataset.status,label=b.textContent;
      b.parentElement.innerHTML=`<div class="license-confirm"><span>Confirmar ${esc(label.toLowerCase())}?</span><button id="confirm-license">Confirmar</button><button id="cancel-license">Cancelar</button></div>`;
      bind('cancel-license',async()=>render());
      bind('confirm-license',async()=>{await changeLicense(uid,status);await admin();message('Acesso atualizado.');});
    });
    root.querySelectorAll('[data-reset-uid]').forEach(b=>b.onclick=()=>{
      const uid=b.dataset.resetUid;b.textContent='Confirmar redefinição';
      b.onclick=()=>action(async()=>{
        const token=await user.getIdToken();
        const response=await fetch('/.netlify/functions/reset-client-password',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({targetUid:uid})});
        let result;try{result=await response.json();}catch{throw Error('A redefinição assistida precisa da função de servidor configurada no Netlify.');}
        if(!response.ok)throw Error(result.error||'Não foi possível redefinir a senha.');
        render();message('Senha redefinida para a123456. Oriente o cliente a entrar e alterar a senha em Minha conta.');
      });
    });
  }; document.getElementById('admin-search').oninput=render;document.getElementById('admin-status').onchange=render;render();
  document.getElementById('admin-history').innerHTML=events.docs.map(d=>{const e=d.data();return `<p class="admin-history-item"><small>${esc(e.createdAt?.toDate().toLocaleString('pt-BR')||'')} · ${esc(({grant:'Liberação',block:'Bloqueio',reactivate:'Reativação',activate:'Ativação por código'})[e.action]||e.action)} · cliente ${esc(e.targetUid)} · responsável ${esc(e.actorUid)}</small></p>`;}).join('')||'<p>Sem alterações registradas.</p>';
}
async function changeLicense(uid,status) {
  try { await F.runTransaction(F.db,async tx=>{
    const ref=F.doc(F.db,'licenses',uid),snap=await tx.get(ref),old=snap.exists()?snap.data():null;
    if(old?.status===status)return;
    const eventRef=F.doc(F.collection(F.db,'licenseEvents')),revision=(old?.revision||0)+1;
    tx.set(ref,{status,createdAt:old?.createdAt||F.serverTimestamp(),createdBy:old?.createdBy||user.uid,
      updatedAt:F.serverTimestamp(),updatedBy:user.uid,revision,lastEventId:eventRef.id});
    tx.set(eventRef,{targetUid:uid,action:!old?'grant':status==='blocked'?'block':'reactivate',previousStatus:old?.status||null,newStatus:status,actorUid:user.uid,createdAt:F.serverTimestamp(),revision});
  }); }catch(e){ if(e.code==='permission-denied')throw Error('Permissão negada ou alteração simultânea. Atualize a lista e confira o status antes de tentar novamente.');throw e; }
}
export function initializeAccess(options) {
  callbacks=options;
  startAuthObserver(async next=>{
    const token=++session; licenseStop?.();roleStop?.();user=next;role=null;loaded=false;opening=false;mode='gate';
    guard();resetMemory();clearTools();
    if(location.hash==='#demo'&&!F.realLocal){await demo();return;}
    if(!user){renderAuth();return;}
    loadingScreen();
    try {
      await syncProfile(next); if(token!==session)return;
      let roleReady=false,licenseReady=false,licenseStatus;
      const showResolvedGate=()=>{if(roleReady&&licenseReady&&!loaded&&!opening&&mode==='gate')waiting(licenseStatus);};
      roleStop=F.onSnapshot(F.doc(F.db,'admins',user.uid),{includeMetadataChanges:true},snap=>{
        if(token!==session)return;
        if(snap.metadata.fromCache&&!snap.exists())return;
        roleReady=true;
        role=snap.exists()&&['owner','seller'].includes(snap.data().role)?snap.data().role:null;
        if(mode==='admin'&&!role){mode='gate';waiting(null,true);}
        else if(loaded && mode==='app') tools();
        else showResolvedGate();
      },()=>{if(token!==session)return;role=null;roleReady=true;if(mode==='admin'){mode='gate';waiting(null,true);}else showResolvedGate();});
      licenseStop=F.onSnapshot(F.doc(F.db,'licenses',user.uid),{includeMetadataChanges:true},async snap=>{
        if(token!==session)return;
        if(snap.metadata.fromCache&&(!snap.exists()||snap.data().status!=='active'))return;
        const active=snap.exists()&&snap.data().status==='active';
        licenseReady=true;licenseStatus=snap.data()?.status;
        if(!active){
          loaded=false;opening=false;
          if(mode==='app')mode='gate';
          guard();resetMemory();showResolvedGate();return;
        }
        if(loaded||opening)return;
        setSessionAccess(true);
        const revision=getSessionRevision();
        opening=revision;
        try{await callbacks.openApp(user,revision);if(token!==session||opening!==revision)return;loaded=true;mode='app';root.hidden=true;document.body.dataset.access='app';tools();}
        catch(e){if(token===session && opening===revision){console.error(e);loaded=false;dataLoadFailure();}}
        finally{if(opening===revision)opening=false;}
      },e=>{console.error(e);loaded=false;waiting(null,true);});
    } catch(e){console.error(e);if(token===session)waiting(null,true);}
  });
}
