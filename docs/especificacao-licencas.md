# Etapa 2 — licenças e permissões

Data: 18/10/2026. Status: especificação e regras candidatas validadas localmente; funcionalidades do aplicativo e regras de produção permanecem inalteradas.

## Escopo confirmado

Licenças sem vencimento, venda externa e liberação manual. O proprietário e o vendedor podem liberar, bloquear e reativar clientes. Em 18/10/2026, o proprietário confirmou que o vendedor não acessa finanças dos clientes e não cria administradores.

O fluxo de cadastro anterior à liberação continua pendente (D2). Esta especificação cobre contas que já possuem UID no Firebase; não implementa pré-autorização por e-mail.

## Matriz de permissões

| Operação | Visitante | Cliente autenticado | Vendedor | Proprietário |
| --- | --- | --- | --- | --- |
| Consultar licença própria | Não | Sim | Sim | Sim |
| Listar perfis comerciais e licenças | Não | Não | Sim | Sim |
| Liberar, bloquear ou reativar cliente | Não | Não | Sim | Sim |
| Ler histórico de licenças | Não | Não | Sim | Sim |
| Consultar próprio perfil administrativo | Não | Sim, se existir | Sim | Sim |
| Criar ou alterar administradores | Não | Não | Não | Procedimento confiável descrito abaixo |
| Acessar finanças de outro UID | Não | Não | Não | Não pelo painel de acesso |
| Ler/gravar finanças próprias | Não | Somente com licença ativa | Somente com licença ativa | Somente com licença ativa |

Papel administrativo autoriza o painel, sem conceder licença financeira implicitamente. O acesso do proprietário pelo console Firebase é uma permissão de infraestrutura separada das permissões do aplicativo.

## Contratos propostos

Nomes e validações abaixo são o contrato técnico para a implementação seguinte. Usar timestamps do servidor e UID como identidade; nome e e-mail servem para apresentação e conferência comercial.

### `licenses/{uid}`

| Campo | Tipo | Regra |
| --- | --- | --- |
| status | string | Somente `active` ou `blocked` |
| createdAt | timestamp | Horário da criação; imutável após criar |
| createdBy | string | UID do administrador que criou; imutável |
| updatedAt | timestamp | Horário de cada alteração |
| updatedBy | string | UID do administrador autenticado |
| revision | inteiro | Começa em 1 e aumenta exatamente 1 por alteração |
| lastEventId | string | Identificador do evento de auditoria criado junto com a alteração |

Não incluir validade, preço, status de pagamento, nome ou e-mail neste documento. Cliente não pode criar, alterar ou excluir licenças. Excluir licenças não será operação do painel; para revogar acesso, usar `blocked`, preservando histórico.

Transições permitidas:

| Origem | Destino | Ação |
| --- | --- | --- |
| Documento ausente | active | Liberação inicial |
| active | blocked | Bloqueio |
| blocked | active | Reativação |

Não criar licença bloqueada para conta sem licença e não gravar transição sem mudança de status. Cadastro ou criação do perfil comercial nunca libera licença automaticamente.

### `accessProfiles/{uid}`

| Campo | Tipo | Regra proposta |
| --- | --- | --- |
| displayName | string | Máximo 120 caracteres; identificação de apresentação |
| email | string | Igual ao e-mail verificado no token de autenticação |
| createdAt | timestamp | Horário do servidor; imutável |
| updatedAt | timestamp | Horário do servidor |

Cliente pode consultar e criar/atualizar apenas o próprio perfil com estes campos, sem campos extras. Administradores consultam e listam os perfis, sem alterar o e-mail de outra conta pelo painel. O perfil não é fonte de autorização; displayName não comprova identidade. Conta sem e-mail verificado deve receber tratamento próprio no cadastro, ainda a definir em D1/D2.

Um perfil criado após login poderá tornar a conta visível como pendente, caso o autocadastro seja escolhido. Se houver pré-cadastro antes do primeiro login, será necessário um contrato separado de convite e resgate, vinculado a identidade verificada. Não criar manualmente um UID a partir de e-mail.

### `admins/{uid}`

Campos: `role` (`owner` ou `seller`), `createdAt`, `createdBy`. Existência de documento válido concede acesso administrativo; sua ausência nega. Cliente consulta somente o próprio documento, sem listar administradores.

Na primeira versão proposta, todas as gravações nesta coleção serão negadas ao SDK cliente, inclusive ao proprietário. Cadastro e revogação administrativos serão feitos pelo proprietário via console ou ferramenta confiável, fora do painel comum. Isso dispensa backend de administração apenas para esta operação pouco frequente. Um futuro recurso para gerenciar vendedores pelo painel exige desenho e validação próprios.

### `licenseEvents/{eventId}`

Campos: `targetUid`, `action` (`grant`, `block`, `reactivate`), `previousStatus` (null, `active` ou `blocked`), `newStatus`, `actorUid`, `createdAt`, `revision`.

Evento é imutável: atualização e exclusão negadas ao SDK cliente. Administradores podem consultar os eventos; clientes comuns não. Não registrar saldos, transações ou informações financeiras nesses eventos.

## Escrita administrativa e auditoria

Proposta técnica: usar SDK Web do Firestore com transação, regras específicas e verificação cruzada entre licença e evento. Não há necessidade demonstrada de introduzir servidor para estas operações nesta versão. Esta escolha só será validada após testes das regras no emulador.

Uma operação administrativa deve:

1. Ler licença atual e determinar transição e revisão seguinte.
2. Gerar identificador novo para evento.
3. Gravar licença e evento na mesma transação.
4. Exigir, nas regras, administrador válido, campos e tipos exatos, autor igual a request.auth.uid e timestamps iguais a request.time.
5. Usar verificação do estado posterior à transação para garantir que o evento apontado por lastEventId foi criado junto, corresponde à licença e tem a revisão correta.
6. Exigir reciprocidade na criação do evento: licença alterada na mesma operação, mesma revisão, alvo, status, autor e referência ao evento. Proibir evento órfão ou reutilizado e alterações sem evento.

Revisões monotônicas e transação protegem a consistência; duas operações que disputam a mesma versão devem reler o estado. O emulador demonstrou que uma operação concorrente pode receber permission-denied por usar estado anterior: o painel deverá reler licença e privilégio administrativo, informar o status atual e não repetir automaticamente uma ação se o administrador perdeu permissão. Se outro administrador já fez a mesma ação, não criar evento repetido. O histórico é protegido contra clientes e operadores do painel; não é imutabilidade perante quem administra a infraestrutura Firebase.

## Regras de acesso financeiro

Preservar o caminho atual `users/{uid}` e exigir simultaneamente sessão autenticada, UID igual ao documento e `licenses/{uid}.status == 'active'`. Documento de licença ausente, inválido ou bloqueado nega operações. Não conceder leitura de dados alheios por papel administrativo.

Licença lida pelo cliente serve para a interface; a decisão do banco depende das próprias regras. Mesmo com JavaScript modificado ou versão antiga do app, as regras devem negar operações não autorizadas. Falha ao consultar a licença não pode liberar uso nem ser apresentada como confirmação de falta de compra.

Não usar cache local de licença como autorização para novas operações no servidor. Bloqueio deve interromper novas operações, sem prometer apagar dados já baixados. O futuro observador de licença deve refletir alterações na interface; negação nas regras permanece independente desse observador.

## Criação inicial dos administradores

1. Identificar UID do proprietário e vendedor em Authentication, sem criar novas contas para usuários existentes.
2. Proprietário com acesso ao console cria os documentos administrativos por procedimento controlado, primeiro no ambiente de teste com identidades fictícias.
3. Validar que vendedor usa apenas operações comerciais permitidas e não consegue criar outro administrador.
4. Em produção, registrar manualmente a operação de concessão/revogação com responsável e data, sem incorporar credenciais ao repositório.

Remover o documento administrativo revoga futuras operações privilegiadas. Para bloquear também finanças próprias, alterar a licença correspondente; são controles separados. Criação de administradores reais e licenças de compradores permanece na etapa de migração/publicação.

## Matriz mínima de testes da implementação

- Cliente ativo acessa apenas o próprio documento; bloqueado e sem licença têm leitura e gravação negadas.
- Cliente não consegue listar licenças, perfis alheios, administradores ou eventos.
- Cliente não consegue alterar licença, papel ou campos extras do próprio perfil.
- Vendedor e proprietário executam as três transições válidas com auditoria atômica.
- Vendedor não acessa finanças alheias e não escreve documentos administrativos.
- Escrita isolada da licença, evento órfão, evento reutilizado, revisão incorreta, autor falso e horário arbitrário são negados.
- Alteração/exclusão de evento, exclusão de licença e transição sem mudança são negadas.
- Concorrência entre administradores mantém revisões e eventos consistentes.
- Remoção de privilégio administrativo nega a próxima operação, mesmo com painel aberto.
- Perfil com e-mail diferente do token ou não verificado não é aceito como perfil verificado.

## Pendências e próximo passo

A permissão do vendedor (D3) está resolvida. D1 e D2 ainda determinam como contas são criadas, verificadas e apresentadas para liberação. Essas decisões não impedem preparar regras candidatas e testes com UIDs fictícios no emulador. O contrato de perfil e qualquer convite devem ser ajustados quando o cadastro for decidido.

## Resultado da validação local

Regras candidatas em `infra/emulators/access.rules`, com configuração separada `access.firebase.json`. A configuração baseline que nega tudo continua em `firebase.json` e `firestore.rules`. Nenhum arquivo de deploy de produção foi criado.

Executar na raiz do projeto:

```powershell
./infra/emulators/validate.ps1 -Access
```

Resultado em 18/10/2026: 60 verificações aprovadas, código de saída 0. Testes em `access.test.mjs`, usando Firebase SDK 13.0.0 e @firebase/rules-unit-testing 6.0.0, com versões fixadas e lockfile atualizado. Foram exercitadas permissões financeiras, listagens, três transições administrativas, falsificação de autor/horário/revisão/ação/alvo, ausência de auditoria, reutilização e edição de eventos, perfis verificados, concorrência e revogação de papel. O seed administrativo usa bypass somente no emulador; as operações sob teste usam contextos de cliente sujeitos às regras.

A execução comprovou uma única transição e quatro eventos totais para a licença submetida a duas tentativas simultâneas após três transições anteriores. A tentativa desatualizada pode ser rejeitada com segurança, exigindo tratamento explícito no futuro painel.

Etapa 2 concluída para o controle por UID e permissões já confirmadas. O cadastro continua dependendo de D1/D2; o contrato de perfis é provisório até essa decisão. Próximo trabalho: integrar a consulta de licença ao aplicativo (etapa 3), mantendo desenvolvimento e testes isolados. A publicação das regras só poderá ocorrer com migração dos compradores e aplicação coordenadas.
