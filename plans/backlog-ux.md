# Backlog de experiência do usuário

Atualizado em 01/11/2026. Issue geral: [#29](https://github.com/4rwill/SistemaFinanceiro/issues/29).

Seguir [CONTRIBUTING.md](../CONTRIBUTING.md) e o [plano detalhado](plano-experiencia-usuario.md). Os critérios de aceite e a validação de cada entrega estão nas issues. Dependências devem estar integradas antes do início da sucessora. As funcionalidades ainda não foram implementadas.

| Etapa | Issue | Depende de |
| --- | --- | --- |
| Preparação | [#30 — docs(workflow): padronizar issues, branches, commits e pull requests](https://github.com/4rwill/SistemaFinanceiro/issues/30) | — |
| 1 | [#31 — fix(persistence): tornar explícitas as falhas de salvamento](https://github.com/4rwill/SistemaFinanceiro/issues/31) | #30 |
| 1 | [#32 — feat(transactions): exibir salvamento e validação no formulário](https://github.com/4rwill/SistemaFinanceiro/issues/32) | #31 |
| 1 | [#33 — feat(transactions): confirmar exclusão e permitir desfazer](https://github.com/4rwill/SistemaFinanceiro/issues/33) | #32 |
| 2 | [#34 — refactor(finance): compartilhar e documentar cálculos mensais](https://github.com/4rwill/SistemaFinanceiro/issues/34) | #31 |
| 2 | [#35 — feat(dashboard): priorizar resumo mensal e seleção de período](https://github.com/4rwill/SistemaFinanceiro/issues/35) | #34, #32 |
| 3 | [#36 — feat(transactions): simplificar cadastro e adicionar lançamento em sequência](https://github.com/4rwill/SistemaFinanceiro/issues/36) | #35, #33 |
| 4 | [#37 — feat(ui): diferenciar estados vazios e falhas de carregamento](https://github.com/4rwill/SistemaFinanceiro/issues/37) | #35, #32 |
| 4 | [#38 — feat(onboarding): orientar os primeiros cadastros](https://github.com/4rwill/SistemaFinanceiro/issues/38) | #36, #37 |
| 5 | [#39 — feat(finance): adicionar vencimentos compatíveis com dados antigos](https://github.com/4rwill/SistemaFinanceiro/issues/39) | #34, #36 |
| 5 | [#40 — feat(dashboard): mostrar próximos pagamentos e atrasados](https://github.com/4rwill/SistemaFinanceiro/issues/40) | #39, #35, #37 |
| 6 | [#41 — feat(ui): consolidar acessibilidade e conforto no celular](https://github.com/4rwill/SistemaFinanceiro/issues/41) | #38, #40 |
| 6 | [#42 — fix(privacy): cobrir todas as superfícies de consulta](https://github.com/4rwill/SistemaFinanceiro/issues/42) | #41 |

## Próximo trabalho

A #34 está implementada em `codex/refactor-34-financial-calculations`, com fórmulas e compatibilidade descritas em [calculos-financeiros.md](../docs/calculos-financeiros.md). Aguarda revisão e validação em develop antes da #35.

A #32 foi aprovada pelo proprietário. A #33 está implementada em `codex/feat-33-delete-undo`, aguardando revisão e validação. Ver [exclusao-lancamentos.md](../docs/exclusao-lancamentos.md).

O PR #44 foi integrado em `develop` e a #31 foi aprovada pelo proprietário. A #32 está implementada em `codex/feat-32-saving-feedback`, com comportamento e evidências em [feedback-lancamentos.md](../docs/feedback-lancamentos.md); aguarda revisão e validação. Após sua aprovação, iniciar #33 na `develop` atualizada. Criar as demais branches somente quando as respectivas issues começarem.

## Acompanhamento

A issue #29 centraliza o checklist de conclusão. Usar os estados Planejada, Pronta, Em desenvolvimento, Em revisão, Em validação e Concluída, com nota do bloqueio quando houver. Atualizar o plano com decisões de cálculo e esquema. Não fechar a issue geral por meio de PR de uma entrega individual.

## Limites

Publicar as issues e o fluxo não implementa funcionalidades nem configura proteção da branch, checks obrigatórios ou implantação. A política de revisão e integração está documentada; configurar enforcement no GitHub é uma tarefa administrativa separada.


As branches partem de `develop` e todos os PRs de entrega têm `develop` como destino. Após os testes e a aprovação do proprietário, promover por PR separado de `develop` para `main`.
