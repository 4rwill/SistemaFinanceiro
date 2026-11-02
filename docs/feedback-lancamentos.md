# Feedback e validação de lançamentos

Entrega da issue [#32](https://github.com/4rwill/SistemaFinanceiro/issues/32), sobre o contrato de persistência da #31.

## Comportamento

- Descrição obrigatória (espaços não contam), valor finito maior que zero e data válida no mês selecionado para gastos variáveis.
- Erros aparecem abaixo dos campos, com `aria-invalid` e `aria-describedby`. O primeiro erro recebe foco; ao editar, a mensagem daquele campo é limpa.
- O modal usa formulário com envio por Enter e validação própria, sem alertas bloqueantes para os lançamentos.
- Durante a operação, campos e botões ficam desabilitados; o botão informa “Salvando…”. Tentativas repetidas e abertura de outro lançamento não duplicam o envio.
- A região de status anuncia salvamento e erro. Ela fica fora da região marcada como ocupada, para que o aviso de salvamento não seja adiado por `aria-busy`.
- Na falha, o contrato da #31 restaura os dados anteriores; o formulário fica aberto, preserva os valores e permite nova tentativa. O foco volta ao botão Salvar.
- No sucesso, o modal fecha e o toast anuncia a confirmação. A demonstração informa que não gravou na nuvem. O toast fica por cinco segundos e seu timer é reiniciado por uma confirmação nova.
- A identificação da sessão impede que uma operação antiga altere o estado visual de um formulário aberto por outra sessão.

O tratamento inline é aplicado ao formulário de lançamento. Cartões, metas e outras ações continuam com o comportamento da #31. Confirmação de exclusão e desfazer pertencem à #33. Nenhum campo persistido foi adicionado ou alterado.

## Verificação

```powershell
node infra/emulators/transaction-form.test.mjs
node infra/emulators/persistence.test.mjs
node infra/emulators/model.test.mjs
node infra/emulators/startup.test.mjs
node infra/emulators/pagination.test.mjs
node infra/build-site.mjs
```

O teste de formulário usa respostas controladas para verificar latência, clique duplo, rollback, retry, foco, datas, controles e troca de sessão. A suite de persistência permanece cobrindo os demais handlers.

Revisão no navegador com emuladores do projeto fictício `demo-sip-finance`:

- Desktop: campos vazios, foco no primeiro erro, envio por Enter, controles bloqueados durante a gravação e confirmação após sucesso.
- Falha de permissão: regras de escrita temporariamente negadas apenas no emulador; erro inline e valores preservados. Após restaurar as regras, retry cria um único registro.
- Largura de 390 px: erros legíveis, modal com rolagem, ações alcançáveis e toast acima da navegação inferior. Demonstração confirma alteração apenas em memória.

O teclado virtual de um aparelho físico e a fala de um leitor de tela não foram testados. A revisão usou viewport de navegador, foco e árvore de acessibilidade.

![Validação em largura de celular](qa/32-mobile-validation.png)

![Falha de gravação com formulário preservado](qa/32-desktop-save-error.png)
