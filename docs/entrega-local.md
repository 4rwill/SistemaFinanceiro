# Entrega local — controle comercial de acesso

Data: 18/10/2026. Guia de execução: [teste-local.md](teste-local.md).

## Implementação realizada

- Etapa 3: inicialização verifica licença antes de carregar/criar dados financeiros; mudanças na licença fecham ou liberam acesso durante a sessão; modelo também verifica autorização antes de persistir.
- Etapa 4: administração com busca por cliente, liberação, bloqueio, reativação, confirmação dentro da linha e últimos 30 eventos. Transação grava licença e histórico juntos. Proprietário e vendedor acessam o painel sem precisar de licença financeira própria.
- Etapa 5: Google preservado e segundo login provisório com e-mail/senha. Inclui cadastro, verificação, recuperação, troca de conta e associação de senha ao UID atual. Não há associação automática insegura por igualdade de e-mail.
- Etapa 6: demonstração pública com dados fictícios de movimentações, cartão e meta. Alterações ficam em memória, podem ser reiniciadas e não são importadas automaticamente para conta real.
- Ambiente local: comando único inicia emuladores e servidor com cinco contas fictícias. Arquivos internos, dependências e diretórios ocultos não são servidos pelo servidor local.

As escolhas provisórias de e-mail/senha, autocadastro e prévia pública foram registradas conforme autorização para avançar sem aguardar novas respostas. Não há prazo de licença nem cobrança no app.

## Validação realizada

- Matriz de regras: 60 verificações aprovadas no emulador, incluindo auditoria, concorrência e revogação administrativa.
- Teste do modelo: nega carga e gravação sem licença, demonstração sem operações no Firebase, reinício de dados fictícios e persistência autorizada.
- Verificação de sintaxe dos novos módulos e do controller.
- Navegador local: entrada por e-mail com vendedor fictício e listagem administrativa conferidas. Dashboard da demonstração renderizado com dados fictícios; captura em `preview-local.png`.
- A automação de cliques ficou limitada por um diálogo nativo pendente de uma versão anterior do painel na aba de testes. A confirmação do painel foi substituída por botões na própria página. A sequência completa de cliques após esse ajuste, cadastro/verificação, recuperação real de e-mail e layout móvel ainda precisam de conferência manual. Não afirmar validação visual integral.

## Itens deliberadamente pendentes

- Número real de WhatsApp e texto comercial definitivo.
- Lista de compradores e UIDs de administradores reais.
- Verificação manual completa dos fluxos em desktop e celular pelo proprietário.
- Configuração real de e-mail/senha e entrega de e-mails no Firebase.
- Migração e publicação coordenadas das regras e do aplicativo (etapa 7).

Nenhuma conta, dado financeiro ou regra de produção foi alterada. Não houve commit, push ou deploy. A versão pública permanece funcionando como antes. As novas regras existem apenas no ambiente local.
