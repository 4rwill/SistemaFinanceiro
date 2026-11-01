# Fluxo de desenvolvimento

## Issue → branch → commits → pull request

Toda entrega começa em uma issue com problema, comportamento esperado, escopo, critérios de aceite, dependências e validação. O plano de UX está em [plans/plano-experiencia-usuario.md](plans/plano-experiencia-usuario.md); sua divisão em entregas está em [plans/backlog-ux.md](plans/backlog-ux.md).

Manter uma branch por issue e um PR focado. Antes de iniciar, verificar alterações locais e dependências. Preservar trabalho de outras tarefas. As novas entregas partem da `develop` atualizada e retornam para ela por PR. O fluxo é `codex/<tipo>-<issue>-<resumo>` → `develop` → testes do proprietário → PR de promoção para `main`, somente após sua aprovação.

## Branches

Formato: `codex/<tipo>-<numero-da-issue>-<resumo-em-kebab-case>`.

Tipos: `feat`, `fix`, `refactor`, `docs`, `test`, `chore`.

Exemplos ilustrativos: `codex/fix-123-save-data-errors` e `codex/feat-124-saving-feedback`. Substituir os números pelos das issues reais. Criar branches apenas quando a tarefa começar; aguardar a integração das dependências na `develop`.

Em um checkout limpo:

```powershell
git fetch origin
git switch develop
git pull --ff-only origin develop
git switch -c codex/fix-123-save-data-errors
```

Se houver trabalho local, concluir seu isolamento antes de trocar a base; não apagar, sobrescrever ou incluir arquivos de outra tarefa. Não fazer push direto na `main` ou na `develop` nem force push em branches compartilhadas.

## Commits

Usar Conventional Commits, com tipo em inglês, escopo curto e descrição em português:

```text
fix(persistence): propagar falhas ao salvar dados
feat(transactions): permitir desfazer exclusão
refactor(dashboard): compartilhar cálculos mensais
docs(workflow): documentar fluxo de contribuição
```

Tipos: `feat` para funcionalidade, `fix` para correção, `refactor` para reorganização sem mudança funcional, `docs` para documentação, `test` para testes e `chore` para manutenção. Cada commit deve representar uma mudança coerente. Explicar o motivo no corpo quando o título não for suficiente. Não incluir dados financeiros reais, credenciais ou artefatos temporários.

## Pull requests e revisão

- Abrir os PRs de entrega contra `develop`, com título no mesmo padrão dos commits.
- Usar o template e incluir `Closes #<issue>` apenas para a entrega efetivamente concluída. Referenciar a issue geral sem encerrá-la.
- Como `main` é a branch padrão, o merge em `develop` pode não encerrar a issue automaticamente. Após a validação do proprietário, atualizar seu estado manualmente e registrar o PR; não esperar a promoção para organizar o acompanhamento.
- Descrever o problema, a mudança observável, a validação e limitações reais. Incluir capturas de tela de mudanças visuais com dados fictícios.
- Abrir como draft enquanto houver trabalho ou verificações pendentes. Solicitar revisão quando os critérios de aceite estiverem atendidos.
- Integrar após revisão e verificações pertinentes passarem. Preferir squash merge, com título convencional, para manter uma entrega por commit na `develop`.
- Após integração, atualizar o acompanhamento e remover a branch remota se não for mais necessária.

Após integrar em `develop`, o proprietário testa e valida o resultado. Abrir um PR separado de `develop` para `main` somente após sua aprovação; não promover automaticamente. Preferir merge commit nessa promoção para preservar a ancestralidade entre as branches. A integração em `develop` não autoriza publicação em produção. Antes de integrar, verificar se o provedor de hospedagem publica automaticamente a branch de destino e coordenar a publicação quando aplicável.

## Validação

Alterações de aplicação devem passar por `pnpm build` e pelos testes existentes pertinentes. Adicionar testes de comportamento para persistência, cálculos, exclusão/restauração e vencimentos. Ajustes puramente documentais precisam de revisão de conteúdo e links, sem exigir testes de aplicação.

Para fluxos autenticados, seguir [docs/teste-local.md](docs/teste-local.md) e usar `./start-local.ps1` com dados fictícios. Registrar no PR os comandos executados e seus resultados; indicar verificações não realizadas. Em mudanças visuais, conferir celular, desktop, teclado, estados vazios, falha e privacidade conforme o escopo. Mudanças no esquema precisam preservar dados antigos e backup/restauração.

## Acompanhamento

Usar os estados **Planejada → Pronta → Em desenvolvimento → Em revisão → Em validação → Concluída** no acompanhamento da issue geral. Uma issue só está pronta quando suas dependências foram integradas e seu aceite está definido. Após merge em `develop`, manter a entrega como Em validação até o proprietário conferir o aceite; então marcar Concluída. Registrar a promoção para `main` separadamente. Bloqueios devem explicar causa e próxima ação.

As regras acima são o acordo do projeto. Proteção da `main` e da `develop`, checks obrigatórios e políticas de merge só estão tecnicamente impostas quando configuradas no GitHub; a presença deste documento não as habilita.
