import assert from 'node:assert/strict';

// Endereços fixos: este teste nunca usa a configuração Firebase do aplicativo.
const project = 'demo-sip-finance';
const auth = 'http://127.0.0.1:9099';
const firestore = 'http://127.0.0.1:8080';
const signup = await fetch(`${auth}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-key`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ returnSecureToken: true }),
});
assert.equal(signup.status, 200, 'Auth local deve criar uma sessão fictícia');
const { idToken, localId } = await signup.json();
assert.ok(idToken && localId, 'Sessão fictícia deve ter token e UID');
console.log('PASS: autenticação fictícia no emulador');

const url = `${firestore}/v1/projects/${project}/databases/(default)/documents/users/${localId}`;
for (const authenticated of [false, true]) {
  for (const method of ['GET', 'PATCH']) {
    const headers = { 'Content-Type': 'application/json' };
    if (authenticated) headers.Authorization = `Bearer ${idToken}`;
    const response = await fetch(url, {
      method,
      headers,
      ...(method === 'PATCH' ? { body: JSON.stringify({ fields: { simulated: { booleanValue: true } } }) } : {}),
    });
    const result = await response.json();
    assert.equal(response.status, 403, `${method}: esperado bloqueio pelas regras`);
    assert.equal(result.error?.status, 'PERMISSION_DENIED');
    console.log(`PASS: ${method}, ${authenticated ? 'autenticado' : 'sem sessão'} -> PERMISSION_DENIED`);
  }
}
console.log('Validação inicial concluída: 5 verificações; nenhum acesso à produção.');
