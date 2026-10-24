# Migração dos usuários anteriores

Data: 24/10/2026. Status: migração executada e conferida após autorização explícita do proprietário.

Resultado da gravação: 23 perfis e 23 licenças ativas criados, com 23 eventos de liberação (69 documentos); duas contas já ativas preservadas. Leitura posterior confirmou 25 licenças ativas e nenhum bloqueio. Nova prévia após execução retornou zero perfis/licenças/documentos a criar e 25 ativos preservados, comprovando conclusão e idempotência. Nenhum documento financeiro, conta Authentication ou papel administrativo foi alterado. Comprovação em `migracao-concluida.png`.

Prévia anterior executada no Cloud Shell, com credenciais do ambiente, após o proprietário iniciar a sessão: 25 contas, 23 perfis ausentes, 23 novas licenças previstas, 2 licenças ativas preservadas, nenhum bloqueio e 69 documentos previstos. Resultado `applied: false`. Comprovação em `migracao-previa.png`. O proprietário confirmou esse resumo antes da gravação.

O proprietário pediu para liberar quem já utilizava o app. A lista visível no Firebase Authentication contém 25 contas; UID e e-mail foram coletados da tabela para `.local-tools/legacy-manifest.json` (ignorado pelo Git). O manifesto limita a operação às contas revisadas, sem incluir novos cadastros automaticamente. A consulta não leu documentos financeiros.

SHA-256 do manifesto: `6a36bf74742579e5b8294efc37f22976d3991ee69bdf1788f87b88d8fb2d0f39`.

## Procedimento preparado

`infra/production/migrate_legacy.py` usa cliente administrativo do Firestore e credenciais do ambiente Google, sem exportar tokens ou criar chaves privadas. Deve ser executado em ambiente administrativo autorizado (Cloud Shell) com `google-cloud-firestore` disponível.

Prévia, sem gravar:

```sh
python3 migrate_legacy.py --manifest legacy-manifest.json --expected-count 25 --expected-sha256 6a36bf74742579e5b8294efc37f22976d3991ee69bdf1788f87b88d8fb2d0f39
```

Somente após aprovação, acrescentar `--apply` para executar a gravação em transação. A operação cria perfis comerciais ausentes, licenças ativas ausentes e eventos de liberação determinísticos. Perfis e licenças existentes são preservados, incluindo bloqueios; não altera contas Authentication, papéis administrativos ou coleção financeira `users`. Ao repetir a execução, registros existentes não são duplicados. O nome de apresentação usa o trecho do e-mail antes de @ quando não há nome no manifesto, sem atribuir nome civil inventado.

Foram aprovados seis testes locais da lógica de planejamento, incluindo idempotência, bloqueios preservados, manifesto vinculado ao hash e rejeição de eventos órfãos. Prévia, gravação autorizada e conferência final em produção concluídas.
