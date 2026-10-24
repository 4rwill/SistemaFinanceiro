# Etapa 1 — diagnóstico de infraestrutura e validação

Data inicial: 17/10/2026. Atualização: 18/10/2026. Status: etapa concluída para o diagnóstico e a validação inicial. Regras publicadas registradas conforme texto do proprietário, sem leitura independente do console.

## Evidências locais

| Item | Resultado |
| --- | --- |
| Repositório remoto | `https://github.com/4rwill/SistemaFinanceiro.git` |
| Aplicação | Site estático, sem manifesto de pacotes ou processo de build encontrado |
| Firebase no código | Projeto `sip-finance`; domínio de autenticação `sip-finance.firebaseapp.com` |
| SDK | Firebase Web 10.7.1 importado por CDN em `index.html` |
| Método de login | Google com popup no código; proprietário confirmou Google como único método atual em 17/10/2026 |
| Dados | Documento financeiro `users/{uid}`, lido com getDoc e gravado com setDoc |
| Autorização local | Login inicia leitura/criação de dados sem consultar licença |
| Dados locais | Importação legada via localStorage e preferência de privacidade; revisar isolamento ao trocar contas |
| Regras publicadas | Texto fornecido pelo proprietário nesta conversa em 17/10/2026; preservado em `infra/snapshots/firestore-2026-10-17.rules`. Não conferido diretamente no console |
| Hospedagem | Netlify: https://4rfinancehub.netlify.app/; site aberto no navegador e configurações de repositório, branches e build confirmadas por capturas do proprietário |
| Ferramentas encontradas no PATH | Node v24.19.0; npm, Java, Firebase CLI e Vercel CLI não encontrados |

Em 18/10/2026, a leitura do HTML público de produção e de develop confirmou `projectId: sip-finance` em ambos, igual ao código local. Não foram feitas consultas a dados financeiros nem mudanças no Firebase ou na hospedagem.

## Conferência externa necessária

### Publicação Netlify confirmada por capturas

Capturas fornecidas pelo proprietário em 17/10/2026 mostram:

- Repositório conectado: `github.com/4rwill/SistemaFinanceiro`.
- Branch de produção: `main`.
- Branch deploys: `develop`.
- Deploy Previews: habilitados para pull requests direcionados à branch de produção ou às branches com branch deploy.
- Runtime: `Not set`.
- Base directory: `/`.
- Package directory: `Not set`.
- Build command: `Not set`.
- Publish directory: `Not set` (sem valor explicitamente configurado na tela).
- Functions directory: `netlify/functions`; a configuração desse caminho não comprova funções implementadas.
- Build status: `Active`.

Esses valores são compatíveis com o site estático observado no repositório. O diretório efetivamente publicado pode ser confirmado nos detalhes de um deploy; não foi inferido como valor explícito da configuração. Nenhuma alteração na Netlify é necessária para registrar esse diagnóstico.

Em 18/10/2026, o proprietário confirmou que produção e desenvolvimento usam o mesmo Firebase. Portanto, a publicação da branch develop não isola o backend de produção. Alterações nas regras desse projeto afetam ambas as versões; os testes de autorização deverão usar os emuladores definidos abaixo ou um projeto separado. O compartilhamento não muda a restrição atual de cada usuário ao próprio documento.

### Autenticação e domínios recebidos

O proprietário confirmou login exclusivamente pelo Google e forneceu a lista abaixo nesta conversa. Informações não conferidas diretamente no console.

| Domínio autorizado | Tipo informado |
| --- | --- |
| localhost | Default |
| sip-finance.firebaseapp.com | Default |
| sip-finance.web.app | Default |
| 127.0.0.1 | Custom |
| develop--4rfinancehub.netlify.app | Custom |
| 4rfinancehub.netlify.app | Custom |
| 192.168.0.1 | Custom |

O domínio de produção informado está incluído. O domínio `develop--4rfinancehub.netlify.app` sugere uma publicação de desenvolvimento, mas não comprova a branch configurada, a existência de isolamento de dados nem o projeto Firebase usado nessa publicação. A presença de um domínio autorizado não concede licença de uso e não substitui as regras do Firestore. Nenhum domínio foi adicionado ou removido nesta etapa.

### Regras recebidas

O proprietário forneceu as regras publicadas em 17/10/2026. A cópia foi preservada sem alteração lógica em `infra/snapshots/firestore-2026-10-17.rules`, separada das regras locais dos emuladores e sem configuração de publicação.

Análise do texto recebido:

- Leitura e escrita em `users/{userId}` exigem sessão autenticada e UID igual ao identificador do documento.
- Uma conta não pode acessar o documento financeiro de outra conta por essas regras.
- Qualquer conta autenticada pode criar, ler, atualizar e excluir seu próprio documento, mesmo sem ter comprado o sistema. Não há consulta de licença.
- Não há autorização para outras coleções nem para subcoleções de `users/{userId}` neste texto. O painel administrativo e as licenças precisarão de regras específicas.
- Não há validação de campos do documento financeiro; a condição limita a identidade de quem opera, mas não a estrutura dos dados gravados.

Essa análise é estática: ainda não houve execução no emulador nem confirmação direta de que o texto corresponde ao banco usado pelo site publicado. A implementação futura deve preservar a condição de titularidade e acrescentar a licença, além de proteger os registros administrativos.

No console Firebase, selecionar `sip-finance` e registrar:

1. Firestore Database: confirmar o projeto e banco aos quais pertencem as regras recebidas. O texto já foi coletado e preservado; não é necessário reenviá-lo se permanecer igual.
2. Authentication → Método de login: Google como único método atual confirmado pelo proprietário; validar configuração detalhada no console quando necessário para implementar o segundo método.
3. Authentication → Configurações → Domínios autorizados: lista recebida e domínio de produção conferido por comparação com o endereço informado.
4. Configurações do projeto → Geral: confirmar o ID do projeto e o app Web usado pelo site.

Na Netlify, repositório, branches e configurações de build foram conferidos por capturas. O proprietário confirmou backend Firebase compartilhado em 18/10/2026. A URL informada é https://4rfinancehub.netlify.app/.

Não é necessário enviar senhas, tokens ou chaves privadas para essa conferência. Após coletar as regras, versionar o retrato publicado em arquivo separado das regras futuras e das regras dos emuladores.

## Ambiente isolado definido

Usar Firebase Local Emulator Suite com ID fictício `demo-sip-finance`, Authentication em `127.0.0.1:9099` e Firestore em `127.0.0.1:8080`. A interface local usa a porta 4000. O prefixo `demo-` identifica projeto sem recursos reais, conforme a [documentação do Firebase](https://firebase.google.com/docs/emulator-suite/connect_firestore).

Configuração preparada em `infra/emulators/firebase.json`. As regras locais começam negando todas as operações; são apenas uma base para validar o ambiente e não representam produção nem implementam a licença. Não há configuração de deploy ou vínculo local com o projeto real.

O aplicativo atual continua conectado ao Firebase configurado em `index.html`. Iniciar emuladores, sozinho, não redireciona o app. Antes de testes de interface, será necessária uma entrada de teste com configuração fictícia e chamadas explícitas a connectAuthEmulator e connectFirestoreEmulator antes de qualquer operação. Nunca usar o app atual como se já estivesse isolado.

## Procedimento reproduzível preparado

Pré-requisitos: Node compatível, npm, Java 21 ou superior e Firebase CLI oficial. Consultar os requisitos da versão instalada na [documentação de instalação](https://firebase.google.com/docs/emulator-suite/install_and_configure). Registrar versões utilizadas ao executar.

Após disponibilizar as ferramentas, na raiz do repositório:

```powershell
node --version
npm --version
java -version
firebase --version
firebase emulators:start --only auth,firestore --project demo-sip-finance --config infra/emulators/firebase.json
```

Não é necessário fazer login na conta de produção para usar o projeto fictício. A primeira execução pode precisar baixar componentes oficiais.

Validação inicial:

1. Confirmar no terminal o ID `demo-sip-finance` e os dois emuladores em execução.
2. Abrir `http://127.0.0.1:4000` e confirmar Auth e Firestore disponíveis.
3. Com cliente de teste conectado explicitamente aos emuladores, tentar ler e gravar um documento fictício: ambas as operações devem retornar permissão negada com a base atual. A interface administrativa do emulador não substitui esse teste de regras.
4. Na etapa de implementação, substituir a base local por regras candidatas e automatizar a matriz de permitidos/negados com SDK cliente e ferramentas de teste de regras. Incluir usuários fictícios ativo, bloqueado, sem licença, vendedor e proprietário; nunca importar dados reais.

## Execução reproduzível e resultado em 18/10/2026

Ferramentas preparadas sem instalação global: Firebase CLI 15.34.0 (dependência fixada em package.json e pnpm-lock.yaml), pnpm 11.25.0 disponível no runtime, Node 24.19.0 e Eclipse Temurin JRE 21.0.12.1+1 portátil. O ZIP Java foi obtido pela API oficial Adoptium e seu SHA-256 comparado com o checksum oficial. Java e componentes baixados ficam em `.local-tools/`, ignorado pelo Git. O emulador Firestore baixado pela CLI é v1.22.0.

Com as dependências já preparadas, executar na raiz:

```powershell
./infra/emulators/validate.ps1
```

Para reinstalar as dependências JavaScript, executar `pnpm install --frozen-lockfile --ignore-scripts` em `infra/emulators`. Java 21 ou superior deve estar no PATH ou no diretório portátil previsto pelo script. O script usa a CLI local, o projeto fixo `demo-sip-finance` e `emulators:exec`, encerrando os serviços ao fim. A validação automatizada dispensa abrir a interface gráfica do emulador.

Resultado observado, código de saída 0:

| Verificação | Resultado |
| --- | --- |
| Criação de sessão fictícia no Auth local | PASS |
| Leitura sem sessão | 403 PERMISSION_DENIED |
| Gravação sem sessão | 403 PERMISSION_DENIED |
| Leitura autenticada | 403 PERMISSION_DENIED |
| Gravação autenticada | 403 PERMISSION_DENIED |

O teste `validate.mjs` usa apenas URLs fixas em 127.0.0.1 e dados fictícios. Validou a base local que nega tudo; não valida ainda as regras de licença nem o fluxo visual do app. O aplicativo permanece ligado à produção e não foi aberto para executar esses testes. O passo manual de interface gráfica descrito acima não foi necessário para essa execução automatizada.

## Estado da verificação

- Configuração JSON validada por parse local.
- Caminho para arquivo de regras conferido localmente.
- Auth e Firestore executados no projeto fictício e encerrados automaticamente; cinco verificações iniciais aprovadas.
- Regras informadas pelo proprietário preservadas e analisadas estaticamente; login Google e domínios registrados conforme informações fornecidas. Configuração de publicação registrada por capturas. Backend compartilhado entre produção e desenvolvimento confirmado pelo proprietário em 18/10/2026; não há isolamento entre essas publicações. A identificação direta do projeto/banco no console permanece sem conferência independente.
- Nenhuma configuração de produção alterada.

## Critério para encerrar a etapa 1

Conferência externa registrada, configurações e snapshot das regras adicionados aos arquivos do projeto, ferramentas e resultados documentados e validação inicial executada. Etapa 1 concluída em 18/10/2026, com a procedência das regras limitada ao texto enviado pelo proprietário. Os arquivos estão preparados no checkout; nenhum commit, push, deploy ou alteração de regras de produção foi realizado.
