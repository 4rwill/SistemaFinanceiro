# Regras financeiras compartilhadas — #34

`js/finance.js` contém funções puras usadas pelo painel, gestão mensal, saldo histórico, faturas e resumo do PDF. Não altera os registros recebidos. Cada valor é convertido para centavos antes das somas; strings numéricas são aceitas, valores não finitos contam como zero e listas ausentes são vazias.

## Diagnóstico e definições

Antes, o painel somava todas as variáveis como saída, incluindo compra no cartão e pagamento da fatura. Gestão mensal e saldo histórico excluíam a compra no cartão do caixa. O PDF repetia as fórmulas e não transportava o saldo de anos anteriores. A fatura de janeiro buscava dezembro do mesmo ano e não descontava pagamentos.

Agora:

- **Receitas registradas:** soma dos lançamentos de entrada. O modelo não registra confirmação de recebimento, portanto o saldo calculado não é um extrato bancário conciliado.
- **Saídas de caixa:** fixas marcadas como pagas e variáveis sem método ou com método `debit`. O pagamento de fatura é uma dessas variáveis. Compra no cartão, inclusive de cartão removido do cadastro, não sai do caixa na compra.
- **Saldo anterior:** receitas menos saídas de todos os períodos anteriores, inclusive outros anos.
- **Saldo calculado:** saldo anterior + receitas do mês − saídas do mês.
- **Saldo de cartões:** compras acumuladas até o período menos pagamentos identificados, limitado a zero por cartão. Inclui compras após fechamento, que só entrarão na próxima fatura.
- **Saldo previsto/comprometido:** saldo calculado − fixas pendentes do mês − saldo de cartões. Fixas pendentes de meses anteriores não são automaticamente transferidas; essa política preserva o comportamento mensal existente.
- **Taxa de economia anual:** (receitas incluídas − saídas incluídas) / receitas incluídas. Não inclui saldo transportado de outros anos; sem receitas, retorna zero.

No painel, ano passado inclui os 12 meses; ano atual inclui até o mês atual; ano futuro não inclui movimentações daquele ano nos indicadores realizados. O gráfico anual continua mostrando os 12 meses cadastrados, usando as mesmas definições de receitas e saídas. As listas de lançamentos continuam exibindo todos os registros, inclusive compras e pagamentos; seus totais brutos não substituem os indicadores de caixa.

## Cartões e quitação

A fatura reúne compras do mês anterior após o fechamento e compras do mês da fatura até o fechamento (inclusive). Janeiro consulta dezembro do ano anterior. Compras sem data não entram numa fatura específica, mas continuam como compromisso. O disponível do limite desconta o saldo acumulado do cartão, incluindo compras já lançadas para ciclos seguintes.

Novos pagamentos recebem `invoicePayment: { cardId, year, month }`, com mês de 0 a 11. A quitação recalcula o saldo pendente a partir dos dados atuais, não aceita cegamente o valor que veio do botão e não gera débito para fatura zerada. O pagamento pertence ao mês/ano selecionado; sua data é o primeiro dia daquele mês. Falha de persistência restaura os dados como nas demais operações.

Para os registros antigos, só se reconhece pagamento quando é saída de caixa, categoria `Cartão de Crédito` (ignorando acentos/caixa) e descrição `Pagamento Fatura <nome>`, com um único cartão correspondente. Sem metadados, usa-se o mês em que foi lançado como período da fatura. Cartões renomeados, removidos ou com nomes duplicados podem impedir essa associação: esses pagamentos seguem como saída de caixa, mas não se inventa um vínculo. Não há migração destrutiva nem correção automática de pagamentos históricos duplicados.

O novo campo opcional é preservado pelo backup JSON e pelo `setDb()`. Dados antigos continuam legíveis. As regras atuais de `users` autorizam o documento por proprietário/licença, sem lista de campos financeiros; não exigem alteração para esse metadado.

### Detalhe da fatura

- A tela de cartões usa o mesmo ciclo e o mesmo saldo pendente da agenda e da quitação. A seção da próxima fatura mostra as compras do mês selecionado após o fechamento e as já registradas no mês seguinte até seu fechamento. Cada compra entra em um único ciclo.
- As listas de compras podem ser recolhidas, buscadas por descrição ou categoria e filtradas por categoria. A paginação usa até 20 compras por página. Filtros e paginação afetam somente as linhas exibidas.
- A dívida total e o limite disponível mostram a posição acumulada até o fim do mês selecionado. Um pagamento com vínculo explícito abate a fatura indicada mesmo se registrado em outro mês. Para a posição acumulada, vale o mês em que a saída de caixa foi lançada.
- Datas ausentes, inválidas ou incompatíveis com o mês de registro ficam em **Compras sem ciclo** e seguem na dívida. Pagamentos reconhecíveis como pagamentos de fatura, mas sem vínculo confiável, permanecem como saídas de caixa e aparecem em **Pagamentos sem associação** no mês em que foram lançados. Metadados com mês/ano inválido também ficam sem associação.
- O detalhe exibe **parcela N de M** e permite consultar os demais ciclos e valores em **Ver parcelas**. Registros antigos com `installment: { number, total }` continuam com sua identificação original.

### Compras parceladas

- No formulário de gasto variável, selecione um cartão e **Parcelada**. Informe o total e a data da compra. O limite é de 2 a 36 parcelas inteiras, com pelo menos R$ 0,01 por parcela. O total é dividido em centavos e o resto é distribuído de um em um às primeiras parcelas.
- Cada compra ocupa um registro na Gestão Mensal e no backup. O ID, a data e o total são os da compra original. O campo opcional `installments` guarda objetos `{ year, month, number, val }`, com mês de 0 a 11 e número começando em 1. O primeiro ciclo usa o fechamento vigente no cadastro e os seguintes são consecutivos. Uma mudança posterior no fechamento mantém os ciclos emitidos.
- A dívida acumulada, o limite disponível e o saldo comprometido consideram o total no mês da compra. A agenda e as faturas consideram apenas a parcela do ciclo. Cada pagamento é registrado uma vez como saída de caixa e reduz a dívida total.
- Edição e exclusão valem para a compra inteira. **Desfazer** restaura a compra com as mesmas parcelas. Se qualquer fatura do plano já recebeu pagamento associado, o app protege a compra contra edição e exclusão. Novos planos também evitam incluir parcelas em faturas já quitadas.

## Exemplo conferido

Com R$ 500 anteriores, receita de R$ 1.000, fixa paga de R$ 200, fixa pendente de R$ 50 e débito de R$ 40: saldo calculado R$ 1.260. Com R$ 180 em compras de cartão, o previsto é R$ 1.030. Ao pagar R$ 160 de fatura, o caixa passa a R$ 1.100 e o cartão fica com R$ 20 pendentes; o previsto permanece R$ 1.030, sem descontar a compra novamente.

## Validação

`finance.test.mjs` cobre o exemplo, centavos, legado, campos ausentes, anos e fechamento em dezembro/janeiro. `finance-integration.test.mjs` exercita os renderizadores reais do painel/mensal e o handler de quitação, incluindo valor obsoleto do botão, quitação repetida e rollback. As seis suítes anteriores e o build também são executados. Não houve revisão visual no navegador nem geração visual do PDF nesta entrega; o layout não mudou.
