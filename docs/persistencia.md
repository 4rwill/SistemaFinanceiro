# Contrato de persistência

Implementação da issue [#31](https://github.com/4rwill/SistemaFinanceiro/issues/31).

## Operações

`saveData(change)` em `js/model.js` recebe um callback síncrono que altera o estado. O modelo verifica autorização, guarda uma cópia do estado anterior, executa a alteração e aguarda a gravação de um snapshot no Firestore.

- Sucesso: resolve com `{ storage: 'cloud' }` e executa os hooks de confirmação e cálculo.
- Demonstração: aplica apenas em memória e resolve com `{ storage: 'memory' }`, sem chamar o Firestore. A mensagem diferencia esse caso de uma gravação na nuvem.
- Falha: restaura o estado anterior e rejeita. O objeto `db` mantém sua identidade; referências aninhadas devem ser obtidas novamente após a operação.
- Operação pendente: rejeita outra alteração na mesma sessão com `app/save-in-progress`, antes de executar seu callback. Os controles visuais de salvamento serão evoluídos na #32.
- Troca de sessão, bloqueio ou reinício de memória: invalida o contexto da operação antiga. Ela não restaura dados nem dispara confirmação sobre a sessão nova. Uma gravação já enviada ao servidor não é cancelada por esse mecanismo.

Alterações feitas antes de chamar `saveData()` não podem ser revertidas por ele. Por isso, todas as ações de usuário passam suas mutações no callback. Chamadas sem callback ficam reservadas à persistência dos dados iniciais e à migração durante o carregamento.

Exceções síncronas nos hooks de UI são registradas separadamente: uma gravação confirmada não deve ser tratada como falha porque a renderização posterior falhou.

## Fronteira com a interface

`saveChanges(change)` em `js/save-controller.js` trata a rejeição para ações disparadas pelo HTML. Retorna o resultado em caso de sucesso ou `null` na falha. O chamador só fecha o formulário, mostra confirmação adicional ou recarrega a página quando recebe um resultado.

O preenchimento permanece no DOM e pode ser reenviado. Em falhas, a interface ativa é atualizada com os dados restaurados. Respostas de uma sessão antiga são ignoradas pela interface. `saveChanges(change, { onError })` permite ao formulário de lançamento mostrar a falha inline; sem esse callback, outras ações mantêm os alertas atuais. Ver [feedback-lancamentos.md](feedback-lancamentos.md).

`loadDataCloud()` usa `saveData()` diretamente. Se a criação ou migração do documento falhar, o erro propaga para o controle de acesso e a aplicação não conclui a abertura com uma confirmação falsa.

A importação passa por `setDb()` dentro da operação, preservando a migração de backups legados. Se a gravação falhar, os dados anteriores são restaurados. O reset também só recarrega após sucesso.

## Validação

Executar na raiz do checkout:

```powershell
node infra/emulators/model.test.mjs
node infra/emulators/persistence.test.mjs
node infra/emulators/startup.test.mjs
node infra/emulators/pagination.test.mjs
node infra/build-site.mjs
```

O teste de persistência exercita os handlers reais com DOM mínimo e respostas controladas de gravação. Cobre autorização, rollback, retry, sobreposição de operações, sessão, formulários, exclusões, fatura, importação, reset, inicialização e demonstração. Não substitui a validação do proprietário na `develop` com navegador e Firebase emulado, conforme [teste-local.md](teste-local.md).
