# Recuperação assistida

Decisões de 24/10/2026: preservar a exceção de licença durante a transição; não exigir confirmação de e-mail no cadastro ou ativação; permitir que vendedor ou proprietário redefina a senha de clientes para `a123456`. A orientação para trocar a senha aparece após a operação, sem obrigar a troca no app.

A ação **Redefinir senha** exige um segundo clique de confirmação. A função no servidor valida o token e a permissão administrativa atual, impede redefinir a própria conta ou qualquer conta administrativa e atende apenas contas que já usam e-mail/senha. Contas exclusivamente Google continuam usando Google. A função revoga sessões renováveis após redefinir e registra o responsável, cliente, horário e resultado, sem salvar senhas na auditoria. Há intervalo mínimo de um minuto entre solicitações para a mesma conta.

## Configuração necessária antes de publicar

O Netlify precisa de `FIREBASE_ADMIN_CREDENTIALS` como variável de ambiente secreta disponível às Functions, contendo as credenciais de uma conta de serviço do projeto `sip-finance`. Ela precisa gerenciar usuários do Firebase Authentication e gravar/consultar Firestore. Nunca adicionar essa credencial ao Git nem aos arquivos publicados. O app retorna uma mensagem de indisponibilidade se a configuração estiver ausente.

Localmente, o servidor também atende a função após reiniciar e carregar essa variável no ambiente. O modo de teste do endpoint usa dependências simuladas em `infra/emulators/reset-password.test.mjs`; nenhuma conta real é alterada por esse teste.

As regras candidatas de `infra/production/activation.rules` precisam ser republicadas junto da interface que remove a confirmação de e-mail. A regra de leitura/gravação de finanças permanece igual à versão anterior.

Testes: `node infra/emulators/reset-password.test.mjs`; `powershell -ExecutionPolicy Bypass -File infra/emulators/validate.ps1 -Activation`.
