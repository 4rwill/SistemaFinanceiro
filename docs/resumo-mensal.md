# Resumo mensal do panorama — issue #35

O panorama usa o mesmo mês e ano da Gestão Mensal e dos Cartões. No primeiro acesso, abre no mês atual. A seleção permanece ao navegar pelas telas; trocar o ano mantém o mês. Recarregar ou entrar em uma nova sessão volta à seleção inicial do app, sem salvar preferências de período entre sessões.

## Indicadores

- **Saldo em caixa:** saldo anterior + entradas do mês − saídas pagas do mês.
- **Entradas do mês:** receitas registradas, sem confirmação bancária de recebimento.
- **Saídas pagas:** fixas pagas e lançamentos em débito, incluindo pagamentos de faturas.
- **Previsão após compromissos:** caixa menos fixas pendentes do mês e dívida de cartões acumulada até o período. Compras já registradas para a próxima fatura também comprometem o saldo. Lançamentos em meses futuros não entram antecipadamente.

O saldo anterior, as fixas pendentes e a dívida dos cartões aparecem separados para explicar a composição. A previsão corresponde ao valor chamado “Comprometido” na Gestão Mensal. As regras são as de [calculos-financeiros.md](calculos-financeiros.md), sem alteração de dados ou migração.

## Resumo do ano e privacidade

O resumo anual mostra entradas, saídas pagas, resultado e taxa de economia. Os totais usam os lançamentos de janeiro a dezembro do ano selecionado, inclusive os já registrados em meses futuros. Mudar só o mês mantém esses totais. O resultado desconta as saídas das entradas, sem contar o saldo anterior. A taxa divide esse resultado pelas entradas e aparece como um traço se não houver entradas. O gráfico mostra os mesmos valores por mês.

No modo privacidade, todos os valores do resumo são mascarados e o gráfico é destruído e ocultado, evitando revelar valores por eixos, proporções ou tooltips. As cores da previsão também não revelam resultado negativo nesse modo. Desativar a privacidade recria o gráfico. A legenda funciona por teclado e expõe seu estado pressionado.

## Roteiro de teste

1. Entrar na demonstração: conferir mês atual e valores iguais na Gestão Mensal.
2. Trocar para dezembro e abrir “Ver lançamentos”. Conferir o destaque de Mensal no rodapé e voltar ao Panorama para verificar que o período foi mantido.
3. Usar uma conta de teste com vários anos e trocar o ano: manter o mês; janeiro deve considerar o saldo de dezembro anterior.
4. Conferir mês vazio: entradas e saídas zeradas, mantendo saldo anterior quando existir.
5. Alternar privacidade: indicadores mascarados e gráfico oculto; reabrir valores restaura o gráfico.
6. Usar Tab/Enter nos controles e legenda. Conferir desktop e celular de 390 px sem rolagem horizontal.

Validação automatizada: `node infra/emulators/dashboard.test.mjs`, testes financeiros e suites existentes de persistência, modelo, formulários, exclusão, inicialização e paginação. Build: `node infra/build-site.mjs` (mesmo comando do script `build`).

Conferência visual realizada na demonstração local em desktop (1440 px) e celular (390 px), com navegação mensal, mês vazio, privacidade e legenda pelo teclado. Evidências: [desktop](qa/35-desktop.png), [celular](qa/35-mobile.png) e [gráfico no celular](qa/35-mobile-chart.png). Virada de ano e múltiplos anos cobertos pelos testes automatizados; sem alterações no Firebase de produção.
