# App local conectado ao Firebase real

Data: 24/10/2026. Regras de transição publicadas no projeto sip-finance após confirmação explícita do proprietário. Console confirmou sucesso e informou que a propagação pode levar até um minuto. Comprovação em `regras-transicao-publicadas.png`.

## Iniciar

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\start-real.ps1
```

Abrir http://127.0.0.1:5174/ e usar a conta Google real do proprietário. O modo real não inicia emuladores, não executa seed e não disponibiliza a demonstração no fluxo local. A configuração vem do servidor local (`/runtime-config.json`), e não de parâmetro de URL. O comando anterior `start-local.ps1` permanece exclusivo dos emuladores, na porta 5173.

Operações no modo real podem alterar dados reais, inclusive perfil comercial, licenças pelo painel e dados financeiros próprios. Não são feitas cópias dos documentos financeiros para um banco de teste.

## Regras propostas para transição

Arquivo: `infra/production/transition.rules`. Antes da publicação, seu conteúdo foi comparado com o texto renderizado do editor. Regras anteriores preservadas em `infra/snapshots/firestore-2026-10-24-before-transition.rules`: texto original registrado em 17/10 e conferido visualmente no console em 24/10. A tentativa inicial de exportar pelo valor do editor retornou vazio; o snapshot foi reconstituído do registro original conferido, sem fingir exportação automática.

- Cada conta continua limitada ao próprio documento financeiro.
- Sem licença explícita, permanece o acesso anterior ao próprio documento no servidor, para não interromper o app público atual durante a migração. Essa é uma compatibilidade temporária, não a proteção comercial final.
- Licença explicitamente bloqueada nega acesso financeiro, inclusive ao app antigo.
- O novo app exige licença ativa na interface para abrir as finanças; o proprietário sem licença pode acessar a administração e liberar a própria conta.
- Perfis verificados, consulta do próprio papel e licenças são habilitados segundo as regras candidatas já testadas.
- Proprietário e vendedor podem listar informações comerciais, conceder/bloquear/reativar com auditoria atômica; não acessam finanças de terceiros nem gravam papéis administrativos pelo SDK cliente.
- Clientes antigos só aparecem no painel depois de terem perfil comercial ou licença; não houve importação de todos os usuários do Authentication. Não presumir que ausência na lista significa ausência de comprador.

Validação: 12 verificações de transição aprovadas no projeto fictício do emulador (portas 8181/9199), incluindo acesso legado, bloqueio explícito, isolamento financeiro e gravação administrativa com auditoria. Nenhum teste gravou dados no Firebase real.

## Estado e limites

O documento owner real e as regras de transição foram publicados com autorização. A migração autorizada dos 25 usuários existentes foi concluída e conferida em 24/10/2026; todos possuem perfil comercial e licença ativa, incluindo o proprietário. Ver `migracao-legado.md`. Acesso por e-mail/senha real depende de habilitação do provedor; usar Google nesta fase. A verificação administrativa não substitui a validação do login e do painel com a conta real pelo proprietário.

Após a migração dos compradores, a exceção para ausência de licença deve ser removida e substituída pela regra estrita já validada em `infra/emulators/access.rules`. A publicação dessa regra definitiva é uma etapa separada.
