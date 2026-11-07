# Exclusão e desfazer — issue #33

A exclusão de um lançamento abre uma confirmação com descrição literal, tipo e mês/ano. A ação remove apenas aquele registro; outras ocorrências de uma despesa fixa permanecem. Cancelar e Escape devolvem o foco ao acionador; Tab fica entre as ações da confirmação. Durante a gravação, os botões ficam bloqueados e a mensagem de status permanece acessível.

Após confirmar, uma faixa oferece **Desfazer por 15 segundos**, com contagem visível. Uma nova exclusão substitui a opção anterior, com aviso prévio no modal. A restauração usa o ano, mês e identidade capturados; procura os vizinhos originais para reinserir o item, mesmo após reordenar a lista. Não depende do índice visual nem do período selecionado no momento de desfazer.

As operações reutilizam o rollback da #31. Falha de exclusão mantém o registro e a confirmação; falha de restauração mantém a opção de retry enquanto o prazo estiver válido. Um registro editado após a abertura da confirmação ou uma identidade já existente na restauração produzem erro em vez de sobrescrever dados.

Troca de conta, bloqueio de acesso e reinício da demonstração limpam a confirmação e o snapshot de desfazer imediatamente. Respostas antigas não alteram a sessão nova. Ao recarregar a página ou expirar o prazo, o snapshot é descartado. Não há lixeira persistente. Apagar todos os dados mantém a confirmação explícita existente e não participa deste mecanismo.

## Verificação

`node infra/emulators/deletion.test.mjs` cobre identidade após reordenação/troca de ano, conflito, falha de gravação e restauração, cancelamento/foco, retry, expiração e invalidação de sessão. Também passam as suítes de persistência, formulário, modelo, inicialização e paginação, além do build `node infra/build-site.mjs`.

O teste automatizado usa dados fictícios e respostas controladas. A aprovação do proprietário ocorre em develop antes da promoção para main.

Revisão no navegador com demonstração local: confirmação com descrição e período, foco inicial em Cancelar, Tab para a ação de exclusão, remoção do registro e restauração por Desfazer, com foco no registro restaurado. Leitor de tela e aparelho físico não foram testados nesta entrega.

![Confirmação de exclusão](qa/33-confirmation.png)

## Padrão visual de ações

Escopo ampliado a pedido do proprietário: botões principais do app financeiro e ações primárias de login/administração usam o amarelo original da marca. Cancelar tem superfície neutra; apenas a confirmação destrutiva usa vinho. Ícones de editar/excluir em lançamentos, metas e cartões compartilham borda discreta, cantos arredondados e foco visível; exclusão tem realce rosado ao hover e nome acessível.

Lançamentos, cartões e metas seguem a ordem real no DOM **Cancelar → Salvar**, igual à ordem visual e de teclado. No desktop, as ações ficam alinhadas à direita; no celular dividem a largura. Foram conferidos no navegador os estados normal, foco e erro do formulário em 390px e a confirmação de exclusão no desktop. As suítes de regressão e o build continuam passando.

A captura `qa/33-save-buttons.png` registra a avaliação inicial de layout; a cor final das ações principais foi restaurada para o amarelo original por solicitação do proprietário.
