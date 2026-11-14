# Plano de evolução da experiência do usuário — S.I.P Finance

Criado em: 25/10/2026.  
Status: planejado; implementação ainda não iniciada.

Organização em 01/11/2026: acompanhamento na [issue #29](https://github.com/4rwill/SistemaFinanceiro/issues/29), divisão em [backlog-ux.md](backlog-ux.md) e fluxo em [CONTRIBUTING.md](../CONTRIBUTING.md). As issues possuem critérios de aceite e dependências; sua criação não indica implementação.

## Objetivo

Facilitar o primeiro acesso, o registro diário e a compreensão das finanças, aproveitando a arquitetura atual em HTML, CSS e módulos JavaScript com Firebase. Este documento organiza as seis ideias aprovadas em entregas pequenas e verificáveis.

## Base atual e decisões de implementação

| Área | Código existente | Direção |
| --- | --- | --- |
| Dados e persistência | `js/model.js`, `saveData()`, hooks do modelo | Tornar sucesso e falha explícitos antes de adicionar novos fluxos de salvamento. |
| Renderização | `js/view.js`, templates carregados sob demanda | Reutilizar renderizadores e componentes visuais; extrair módulos pequenos quando houver responsabilidade nova. |
| Navegação e período | `js/navigation.js`, seletores de mês/ano | Manter um contexto de período coerente entre painel, lançamento e cartões. |
| Lançamentos | `js/transactions.js`, `templates/modals.html` | Evoluir o formulário existente e preservar edição, replicação de fixas e forma de pagamento. |
| Cartões e metas | Controllers próprios e templates | Reutilizar fluxos existentes no primeiro acesso e nas ações contextuais. |
| Integração | `script.js` | Manter a composição e os handlers necessários aos eventos HTML, evitando concentrar nele novas regras. |
| Aparência | `style.css`, `index.html` | Reutilizar variáveis e padrões atuais; aplicar acessibilidade em cada entrega. |

Já existem botão de adicionar no celular, sugestões de categorias, data inicial no formulário, modo privacidade e paginação de lançamentos. Melhorar esses recursos antes de criar alternativas duplicadas.

O arquivo `plans/implementation_plan_features.md` contém um diagnóstico anterior. Suas afirmações não devem ser tratadas como retrato atualizado: revalidar cada ponto no código antes de usá-lo. Este plano orienta especificamente a evolução de UX aprovada nesta conversa.

## Sequência e dependências

1. **Base de confiança:** salvamento, erros, confirmação e desfazer.
2. **Clareza financeira:** resumo mensal e contexto do período.
3. **Agilidade:** lançamento rápido apoiado no formulário atual.
4. **Primeiro uso:** estados vazios e orientação com os fluxos anteriores prontos.
5. **Planejamento:** vencimentos e próximos pagamentos, após definir os dados necessários.
6. **Revisão integrada:** conforto no celular, acessibilidade e privacidade de ponta a ponta.

Celular, acessibilidade e privacidade são critérios de todas as etapas; a última entrega consolida a revisão. A agenda depende do resumo financeiro e de uma evolução compatível dos dados. O primeiro uso depende de ações estáveis de cadastro.

## Etapa 1 — Confiança ao salvar e corrigir

**Resultado:** a pessoa entende o que aconteceu e consegue corrigir erros sem perder o preenchimento.

### Tarefas

- [ ] Definir um contrato consistente para `saveData()`: retorno explícito de sucesso/falha ou propagação de erro, adaptando os chamadores.
- [ ] Tratar o ponto atual em que `saveData()` captura erro internamente e o chamador pode continuar como se tivesse salvado.
- [ ] Exibir estados de salvando, salvo e falha; impedir envio duplicado enquanto a operação estiver pendente.
- [ ] Preservar formulário e contexto em falhas; definir reversão ou sinalização de alterações em memória ainda não persistidas.
- [ ] Diferenciar demonstração de gravação na nuvem nas mensagens.
- [ ] Substituir validações com `alert()` por mensagens junto aos campos, associadas ao input e com foco no primeiro erro.
- [ ] Criar confirmação acessível para exclusão, identificando o lançamento e o alcance da ação.
- [ ] Adicionar desfazer para exclusão simples de lançamento: guardar registro, posição, ano e mês; restaurar por identidade, sem depender do índice atual da tabela.
- [ ] Definir prazo visível para desfazer e tratamento de falha na restauração; limpar a ação pendente ao trocar de usuário/sessão.
- [ ] Manter confirmação explícita para apagar todos os dados; não estender o desfazer simples a operações amplas nesta etapa.

**Arquivos:** `js/model.js`, `js/transactions.js`, `js/view.js`, `templates/modals.html`, `style.css`, `script.js`. Revisar também os chamadores em cartões, metas e configurações ao mudar o contrato de persistência.

**Aceite:** salvar com sucesso mostra confirmação correta; falha não fecha o formulário nem exibe sucesso; dois toques não duplicam o lançamento; desfazer restaura somente o item removido no período correto; modais funcionam com teclado e devolvem o foco ao fechar.

## Etapa 2 — Painel com foco no mês

**Resultado:** a tela inicial responde “como estou neste mês?” sem misturar períodos nos indicadores principais.

### Tarefas

- [ ] Documentar as fórmulas atuais de saldo, saldo anterior, comprometido, receitas e despesas antes de alterar a apresentação.
- [ ] Definir e rotular o que significa saldo atual e saldo previsto conforme os dados disponíveis. Não presumir recebimento confirmado quando o modelo não registra essa distinção.
- [ ] Exibir mês e ano claramente e permitir trocar o período no painel.
- [ ] Priorizar resumo mensal: saldo atual, despesas pendentes/comprometidas e previsão após pagamentos, com explicações curtas.
- [ ] Manter a visão anual como informação complementar com período explícito.
- [ ] Compartilhar cálculos entre painel e gestão mensal para evitar divergências.
- [ ] Revisar cartões e pagamento de fatura para impedir dupla contagem da compra e da quitação.
- [ ] Ao abrir pela primeira vez, usar o mês atual; ao navegar entre telas, respeitar o período escolhido.

**Arquivos:** `templates/dashboard.html`, `templates/monthly.html`, `js/view.js`, `js/model.js`, `js/navigation.js`, `script.js`, `style.css`.

**Aceite:** painel e gestão mensal concordam para o mesmo período; casos com saldo anterior, fixa paga/pendente, compra no cartão e fatura quitada têm resultados conferidos; alternar ano não mistura dados; indicadores respeitam o modo privacidade.

## Etapa 3 — Lançamento rápido

**Resultado:** registrar uma despesa exige poucos passos e permite continuar cadastrando.

### Tarefas

- [ ] Tornar a ação “Novo lançamento” fácil de localizar no desktop e no celular, reaproveitando o botão móvel existente.
- [ ] Facilitar a escolha entre receita, despesa fixa e gasto variável, mantendo termos coerentes nas telas.
- [ ] Exibir primeiro os campos essenciais; revelar cartão, replicação e outras opções quando aplicáveis.
- [ ] Revisar a data inicial existente: usar data local e deixar claro quando o lançamento pertence a um mês diferente do atual, sem atribuir silenciosamente uma data incompatível.
- [ ] Mostrar categorias recentes sem remover as sugestões atuais; separar preferências por usuário e isolar demonstração.
- [ ] Adicionar “Salvar e adicionar outro” somente para criação; limpar os campos necessários após sucesso e preservar o contexto útil.
- [ ] Revisar foco, teclado numérico, rótulos e posição dos botões com teclado virtual aberto.

**Arquivos:** `js/transactions.js`, `templates/modals.html`, `js/view.js`, `index.html`, `style.css`, `script.js`.

**Aceite:** cadastrar, editar e repetir lançamentos continuam funcionando; o próximo formulário só é limpo após sucesso; mês/ano de destino ficam claros; as ações permanecem acessíveis com teclado virtual aberto.

## Etapa 4 — Primeiro acesso e estados vazios

**Resultado:** uma conta sem dados recebe orientação útil, sem um tutorial obrigatório.

### Tarefas

- [ ] Mostrar um roteiro curto: cadastrar receita, adicionar despesa e, opcionalmente, cadastrar cartão.
- [ ] Reutilizar os formulários reais e atualizar o progresso a partir dos dados existentes.
- [ ] Permitir dispensar e reabrir a orientação; isolar preferências por usuário.
- [ ] Diferenciar conta sem dados, mês vazio e filtro sem resultados.
- [ ] Criar estados vazios para painel, lançamentos, cartões e metas, com texto breve e ação contextual.
- [ ] Não confundir falha de carregamento com ausência de dados; oferecer tentativa novamente em erros de templates/dados.
- [ ] Exibir orientação financeira apenas após o fluxo atual de autenticação e autorização liberar a aplicação; respeitar a demonstração existente.

**Arquivos:** `js/view.js`, templates de dashboard/mensal/cartões/metas, `js/navigation.js`, `script.js`, `style.css`; integrar com o ciclo atual de `js/access.js` sem alterar regras administrativas.

**Aceite:** conta nova consegue fazer o primeiro cadastro a partir da orientação; conta antiga não recebe instrução indevida; falhas mostram erro em vez de “nenhum registro”; filtros vazios oferecem limpar filtro.

## Etapa 5 — Próximos pagamentos e vencimentos

**Resultado:** a pessoa vê o que precisa pagar, quando e qual ação pode executar.

### Preparação dos dados

- [ ] Separar conceitualmente data do lançamento, vencimento e pagamento. Hoje há lançamentos com `date`, fixas com `paid` e cartões com `closing`; fechamento não é vencimento.
- [ ] Propor campos opcionais para vencimento de despesas e dia de vencimento do cartão, com exemplos de registros antigos e novos.
- [ ] Definir tratamento de dias 29, 30 e 31, ano bissexto, virada de mês/ano e comparação de datas locais.
- [ ] Preservar registros antigos sem inventar vencimentos: exibir “Vencimento não informado” e permitir completar o cadastro.
- [ ] Verificar impacto em carga, salvamento, importação/exportação, demonstração e regras de validação existentes.

### Interface

- [ ] Criar lista ordenada de próximos vencimentos e atrasados, inicialmente na própria aplicação.
- [ ] Exibir descrição, valor, vencimento e status, usando texto além de cor.
- [ ] Oferecer ação de pagar conforme o tipo: reutilizar o fluxo de quitação de fatura e evitar tratá-la como uma despesa fixa comum.
- [ ] Definir o alcance temporal da lista e deixá-lo explícito, inclusive quando ultrapassar o período selecionado.
- [ ] Atualizar a lista após pagamento, edição ou exclusão e mostrar estado vazio útil.

**Arquivos:** `js/model.js`, `js/transactions.js`, `js/cards-controller.js`, `js/view.js`, templates de modais/cartões/dashboard e `style.css`. Extrair um módulo próprio para agenda se a responsabilidade justificar.

**Aceite:** itens pagos saem da lista; vencimento e fechamento ficam distintos; dados antigos carregam normalmente; viradas de mês/ano funcionam; pagar uma fatura não duplica despesas; lista e resumo usam definições financeiras compatíveis.

**Limite desta entrega:** notificações push, lembretes em segundo plano e sincronização offline ficam para um planejamento posterior.

## Etapa 6 — Revisão integrada de celular, acessibilidade e privacidade

**Resultado:** os fluxos anteriores funcionam com conforto em telas pequenas e diferentes formas de interação.

### Tarefas

- [ ] Revisar telas em larguras de 360, 390, 768 e 1280 pixels, reutilizando a adaptação atual de tabelas para celular.
- [ ] Verificar botões, navegação inferior, áreas seguras e formulários longos; adotar áreas de toque de pelo menos 44 × 44 px nas ações principais.
- [ ] Garantir rótulos acessíveis em ações por ícone, foco visível, navegação por teclado, fechamento de modais e contraste legível.
- [ ] Associar labels e mensagens de erro aos campos; anunciar salvamento e falhas de forma acessível.
- [ ] Melhorar a descoberta do modo privacidade existente e indicar claramente seu estado.
- [ ] Auditar valores em cards, tabelas, gráficos e tooltips, busca, agenda, mensagens e novos componentes.
- [ ] Definir como valores aparecem durante edição e exportação explícitas, mantendo o comportamento previsível para a pessoa.
- [ ] Conferir que paginação, filtros e estado da navegação não se perdem ao salvar ou desfazer.

**Arquivos:** `index.html`, `style.css`, `templates/*.html`, `js/view.js`, `js/search.js` e controllers envolvidos.

**Aceite:** fluxos principais funcionam sem rolagem horizontal da página no celular; teclado não encobre a ação principal; modais são operáveis por teclado; modo privacidade cobre todas as novas superfícies de consulta.

## Validação e organização das entregas

- Criar branches a partir de `develop` atualizada e abrir todos os PRs de entrega contra `develop`. Após testes e aprovação do proprietário, promover por PR separado de `develop` para `main`.
- Implementar uma etapa por mudança revisável; marcar tarefas apenas após conferir o aceite.
- Usar `start-local.ps1` e os emuladores documentados em `docs/teste-local.md` para os fluxos autenticados e de persistência. Não publicar em produção como parte da execução deste plano.
- Rodar `pnpm build` após alterações de aplicação e os testes existentes pertinentes ao código alterado.
- Adicionar testes de comportamento para mudanças de persistência, desfazer, cálculos e vencimentos; verificar visualmente layout, mensagens e interação.
- Conferir pelo menos: conta vazia, conta com dados antigos, demonstração, falha de salvamento, período sem lançamentos, troca de ano e uso no celular.
- Se houver mudança em campos persistidos, validar compatibilidade com backup e restauração antes de encerrar a entrega.
- Registrar aqui decisões de fórmulas, esquema e comportamento que surgirem durante a implementação.

## Primeira entrega sugerida

Começar pelo contrato de `saveData()` e pelo tratamento de erro no formulário de lançamento. Em seguida, concluir feedback de salvamento, confirmação e desfazer. Essa base evita que o lançamento rápido e o primeiro acesso deem confirmação de sucesso quando os dados não foram persistidos.

## Registro de progresso

| Etapa | Status | Evidências / decisões |
| --- | --- | --- |
| 1. Confiança ao salvar e corrigir | Em desenvolvimento | #31 aprovada em develop. #32: feedback e validação implementados, revisão/validação pendentes. #33 ainda não iniciada. Ver `docs/feedback-lancamentos.md`. |
| 2. Painel mensal | Não iniciada | — |
| 3. Lançamento rápido | Não iniciada | — |
| 4. Primeiro acesso | Não iniciada | — |
| 5. Próximos pagamentos | Não iniciada | — |
| 6. Revisão integrada | Não iniciada | — |
