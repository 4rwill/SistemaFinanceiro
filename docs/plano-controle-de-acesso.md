# Plano de implementação do controle de acesso

Data: 17/10/2026  
Status: planejamento inicial; execução das funcionalidades ainda não iniciada.  
Decisões de referência: [controle-de-acesso.md](controle-de-acesso.md).

Atualização em 18/10/2026: etapas 1 e 2 concluídas; funcionalidades das etapas 3–6 integradas para teste local. Ver [entrega-local.md](entrega-local.md) e [teste-local.md](teste-local.md). As listas abaixo preservam os critérios de acompanhamento; publicação e validação manual integral ainda pendentes. D1/D2/D4 receberam escolhas provisórias autorizadas para avançar, sem se tornarem decisões definitivas.

## Resultado esperado

Compradores autorizados usam seus dados normalmente. Visitantes e contas sem licença encontram uma experiência comercial com contato do vendedor e uma prévia simulada. Proprietário e vendedor administram os acessos. A licença não vence e a venda ocorre fora do app.

Este plano permite avançar por etapas. Recomendações abaixo não substituem decisões pendentes do proprietário.

## Diagnóstico local realizado

- `index.html` inicializa Firebase e disponibiliza Authentication e Firestore ao app.
- `js/model.js` observa a sessão, faz login Google e lê/grava o documento financeiro `users/{uid}`.
- `script.js`, no callback de `startAuthObserver`, esconde o login assim que há uma sessão e chama `loadDataCloud()` antes de montar a interface.
- Hoje, esse fluxo local não consulta uma licença antes de carregar os dados. O bloqueio deve ser inserido antes dessa leitura e da exibição do app.
- `loadDataCloud()` também cria dados de contas novas e oferece importação de dados locais. Essas ações deverão acontecer somente depois da autorização.
- Não foram encontrados arquivos locais de regras, configuração de publicação ou testes na inspeção inicial. As regras publicadas e a hospedagem continuam pendentes de conferência.

## Etapas e critérios de conclusão

### 1. Conferir infraestrutura e preparar validação

Diagnóstico e procedimento: [diagnostico-infraestrutura.md](diagnostico-infraestrutura.md). Situação em 18/10/2026: etapa 1 concluída; emuladores executados, cinco verificações aprovadas e Firebase compartilhado confirmado no HTML público.

- [x] Mapear o fluxo local de autenticação e dados.
- [x] Consultar e registrar as regras publicadas do Firestore (texto fornecido pelo proprietário em 17/10/2026; confirmação do projeto/banco ainda pendente).
- [x] Conferir provedores de login, domínios autorizados e projeto Firebase usado em produção.
  - Google e lista de domínios informados pelo proprietário. HTML público consultado em 18/10/2026 confirmou sip-finance em produção e develop. Regras registradas conforme texto do proprietário; testes usam projeto fictício nos emuladores.
- [x] Conferir processo de publicação e branch na Netlify: repositório conectado, produção em main, branch deploy em develop e configurações de build registrados por capturas; endereço https://4rfinancehub.netlify.app/.
- [x] Definir ambiente isolado para testes de autorização, com dados fictícios e sem clientes reais.
- [x] Preparar arquivos versionáveis de configuração, regras e dependências, sem credenciais privadas (sem commit nesta etapa).
- [x] Executar validação inicial isolada: autenticação fictícia e quatro operações negadas pelas regras locais.

Entrega: diagnóstico de infraestrutura e procedimento reproduzível de validação. Conclusão exige conhecer as regras atuais e o caminho de publicação. Pode avançar agora na parte local; depende do console para concluir.

### 2. Definir licenças, perfis e regras de autorização

Etapa 2 concluída em 18/10/2026 para licenças por UID: [especificacao-licencas.md](especificacao-licencas.md). Regras candidatas com auditoria passaram em 60 verificações no emulador; contrato de cadastro permanece dependente de D1/D2. Nenhuma regra publicada.

- [x] Especificar contratos dos registros de licença e dos perfis administrativos.
- [x] Definir estados de licença: ausência de licença resulta em acesso não liberado; licença ativa autoriza; bloqueada nega.
- [x] Separar esses estados dos estados de interface: visitante, verificando, autorizado, não liberado, bloqueado e erro de verificação.
- [x] Definir como cada cliente consulta apenas sua autorização e como administradores listam os clientes.
- [x] Definir liberação e bloqueio com registro de responsável e horário, protegido contra adulteração (contrato especificado; validação pendente).
- [x] Planejar a criação inicial do proprietário por procedimento confiável fora do navegador comum.
- [x] Especificar e validar regras: operações diretas no Firestore com transação, auditoria atômica e restrições de papel, testadas apenas nos emuladores.

Proposta de estrutura a validar:

| Registro | Finalidade | Campos iniciais propostos |
| --- | --- | --- |
| `users/{uid}` | Dados financeiros já existentes | Preservar estrutura atual |
| `licenses/{uid}` | Autorização de uso | status, createdAt, updatedAt, updatedBy |
| `accessProfiles/{uid}` | Identificação mínima para atendimento | nome e e-mail, com origem e campos editáveis definidos |
| `admins/{uid}` | Perfil administrativo | papel de proprietário ou vendedor |
| Histórico administrativo | Rastrear liberações e bloqueios | alvo, ação, autor, horário; estrutura final a definir |

Nenhum cliente pode conceder licença ou papel administrativo a si mesmo. Recomenda-se que somente o proprietário gerencie administradores e que o vendedor não tenha acesso aos dados financeiros. Esses limites ainda precisam de confirmação. Pré-cadastro por e-mail, se escolhido, exige desenho adicional para associar a autorização a uma identidade verificada; não será presumido como parte deste modelo por UID.

Entrega: modelo de dados, matriz de permissões, regras candidatas e testes locais concluídos. D3 confirmada; D1/D2 continuam determinando o fluxo de cadastro, sem bloquear o contrato de licenças por UID.

### 3. Inserir a verificação de acesso no aplicativo

- [ ] Criar módulo de consulta de autorização separado do modelo financeiro.
- [ ] Alterar a inicialização para verificar sessão e licença antes de ler, criar, importar ou exibir dados financeiros.
- [ ] Construir telas de verificação, acesso não liberado, bloqueio e falha temporária, com opção de trocar de conta.
- [ ] Limpar dados em memória e conteúdo da interface ao sair ou trocar de conta; impedir resposta assíncrona de uma sessão anterior de preencher a nova sessão.
- [ ] Planejar atualização de status durante a sessão, para refletir liberação ou bloqueio sem depender apenas de um novo login.
- [ ] Garantir tratamento de permissão negada em leituras e gravações; não transformar falha de rede em mensagem de falta de compra.
- [ ] Aplicar regras que exijam proprietário dos dados e licença ativa para operações financeiras.

Entrega: fluxo protegido na interface e no banco. Critério: conta sem licença não consegue acessar dados nem por chamadas diretas; conta autorizada mantém suas funcionalidades. As regras protegem novas operações no servidor; um bloqueio não apaga informações que já tenham sido baixadas pelo usuário.

### 4. Construir administração de clientes

- [ ] Criar listagem com nome/e-mail, identificador, status e busca.
- [ ] Implementar liberação e bloqueio conforme permissões definidas.
- [ ] Mostrar resultado das operações e histórico administrativo.
- [ ] Permitir consulta de status sem abrir dados financeiros do cliente.
- [ ] Caso haja autocadastro, limitar o que o próprio usuário pode registrar no perfil; impedir inclusão de papéis ou status de licença.

Entrega: proprietário e vendedor conseguem operar a venda manual. Critério: acesso à URL ou manipulação da interface não permite ações administrativas sem permissão. Depende de D2 e D3.

### 5. Melhorar login e cadastro

- [ ] Escolher o segundo método de login e desenhar entrada, cadastro e recuperação quando aplicável.
- [ ] Manter login Google e planejar associação dos métodos à mesma identidade.
- [ ] Definir verificação de e-mail e tratamento de contas existentes antes de usar e-mail para qualquer associação de compra.
- [ ] Tratar conflito de provedores sem criar licença duplicada nem transferir dados automaticamente apenas por igualdade de e-mail.
- [ ] Implementar a sequência de cadastro escolhida, preservando a separação entre conta criada e acesso liberado.

Entrega: segundo método de entrada utilizável, com recuperação e continuidade dos dados. Depende de D1 e D2. O controle de licença pode ser desenvolvido e validado inicialmente com Google.

### 6. Criar demonstração e contato comercial

- [ ] Definir funções demonstráveis e acesso com ou sem login.
- [ ] Criar conjunto fixo de dados fictícios e indicação visível de demonstração.
- [ ] Separar o estado da demonstração do estado financeiro real, inclusive ao entrar e sair de uma conta.
- [ ] Impedir gravações no Firestore real e importação automática dos dados simulados.
- [ ] Disponibilizar ação para reiniciar a demonstração e falar com o vendedor.
- [ ] Inserir contato e texto comerciais confirmados; não publicar botão com número fictício.

Entrega: visitante experimenta o escopo definido e encontra o vendedor. Critério: nenhuma operação da prévia altera dados de clientes. Depende de D4 e D5.

### 7. Migrar compradores e publicar

- [ ] Receber lista de compradores e identificar seus UIDs existentes; e-mail serve para conferência, sem recriar contas.
- [ ] Preparar recuperação dos dados e guardar a versão das regras anteriores para diagnóstico.
- [ ] Cadastrar proprietário, vendedor e licenças dos compradores confirmados por procedimento controlado.
- [ ] Validar fluxos em ambiente isolado e depois com contas de teste na publicação.
- [ ] Planejar janela de transição e ordem de ativação: autorizações existentes primeiro; regras e aplicação de forma coordenada. Evitar publicar a nova interface com regras permissivas.
- [ ] Verificar comportamento de sessões abertas e versões antigas do app quando as novas regras entrarem em vigor.
- [ ] Conferir acesso e dados dos compradores atuais após publicação.
- [ ] Documentar recuperação em caso de falha, mantendo a restrição a compradores; não usar regras públicas como solução de emergência.

Entrega: acesso restrito em produção, com clientes atuais preservados. Depende de D6, D7 e das validações anteriores.

## Decisões pendentes e impacto

| ID | Decisão/informação | Necessária antes de | O que pode avançar enquanto isso |
| --- | --- | --- | --- |
| D1 | Segundo login: senha, link por e-mail ou outro | Implementar o novo método | Licenças e fluxo com Google |
| D2 | Autocadastro, pré-cadastro pelo administrador ou ambos | Fechar cadastro e associação da compra | Modelo de autorização por UID e estados da interface |
| D3 | Resolvida em 18/10: vendedor libera, bloqueia e reativa; sem finanças alheias ou criação de administradores | Implementar conforme matriz documentada | Especificação e desenho do painel |
| D4 | Demonstração pública e funcionalidades disponíveis | Implementar a prévia | Preparar proposta de dados fictícios |
| D5 | WhatsApp e mensagem | Publicar contato comercial | Desenhar tela de acesso não liberado |
| D6 | Compradores atuais e contas administrativas | Ativar bloqueio em produção | Desenvolvimento e testes com contas fictícias |
| D7 | Hospedagem e configuração/regras do Firebase | Fechar segurança e publicação | Diagnóstico local e contratos propostos |

## Validação mínima antes da ativação

| Cenário | Resultado exigido |
| --- | --- |
| Visitante | Não lê ou grava dados reais; acessa somente experiência pública definida |
| Conta sem licença | Vê orientação comercial; não cria dados financeiros automaticamente |
| Comprador ativo | Lê e altera apenas seus próprios dados |
| Conta bloqueada | Novas operações financeiras negadas; interface reflete bloqueio |
| Cliente tenta alterar licença ou papel | Operação negada pelo banco |
| Cliente tenta acessar outro UID | Operação negada pelo banco |
| Vendedor | Atua apenas conforme matriz de permissões aprovada |
| Falha de rede na verificação | Estado de erro com tentativa novamente, sem liberar uso nem alegar falta de compra |
| Troca de conta | Sem dados ou respostas assíncronas da conta anterior |
| Segundo método de login | Mantém identidade e histórico quando associado corretamente |
| Demonstração | Nenhuma gravação real e nenhum dado pessoal exposto |
| Cliente atual e versão antiga | Dados preservados e comportamento conhecido na transição |

As regras devem ser testadas com operações permitidas e negadas, preferencialmente no emulador do Firebase. Os fluxos visuais devem ser conferidos em desktop e celular. A configuração dessa validação faz parte da etapa 1.

## Próximo passo executável

Testar manualmente o produto local com as contas fictícias e revisar escolhas provisórias de login/cadastro/demonstração. Após receber contato comercial e lista de compradores, preparar migração e publicação coordenadas. Nenhum bloqueio deve ser ativado para clientes reais antes dessa preparação.
