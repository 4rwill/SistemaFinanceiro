# Testar o controle de acesso localmente

Atualizado em 18/10/2026. Funcionalidades integradas no checkout; nada publicado.

## Iniciar nesta máquina

Na pasta `C:\Projetos\SistemaFinanceiro`, executar no PowerShell:

```powershell
./start-local.ps1
```

Abrir http://127.0.0.1:5173. Manter o terminal aberto; Ctrl+C encerra servidor e emuladores. Não executar duas instâncias ao mesmo tempo. Se o ambiente já estiver rodando, basta abrir o endereço. Os emuladores usam portas 8080 e 9099; o servidor usa 5173. Java portátil e dependências já foram preparados nesta estação e não são incluídos no Git.

O app em localhost/127.0.0.1 usa exclusivamente `demo-sip-finance` e os emuladores. Não há opção de trocar para produção por parâmetro da URL. O navegador ainda precisa de internet para baixar as bibliotecas e fontes CDN utilizadas pelo app original.

## Contas prontas

Todas usam a senha fictícia **TesteLocal123!**.

| E-mail | Experiência inicial |
| --- | --- |
| proprietario@teste.local | Administrador proprietário; botão Administrar acessos |
| vendedor@teste.local | Administrador vendedor; botão Administrar acessos |
| cliente@teste.local | Licença ativa e sistema financeiro liberado |
| pendente@teste.local | Sem licença; aguarda liberação |
| bloqueado@teste.local | Licença bloqueada |

Use perfis separados de navegador, ou janela anônima, para testar vendedor e cliente ao mesmo tempo. Abas no mesmo perfil compartilham o login e a troca de conta.

O seed local cria identidades fictícias verificadas e papéis administrativos sem credencial de produção. Ao reiniciar os emuladores, os dados são zerados e essas contas são recriadas. Não há persistência entre reinicializações nesta versão de teste.

## Roteiro de teste

1. Sem login, abrir a demonstração. Usar dashboard, gestão mensal, cartões e metas. Alterações ficam em memória e não são gravadas no Firestore.
2. Reiniciar a prévia para recuperar os valores fictícios; sair da prévia retorna à sessão/login atual.
3. Entrar como pendente e conferir a mensagem de acesso não liberado. Em Minha conta, conferir o e-mail.
4. Em outro perfil, entrar como vendedor e abrir Administrar acessos. Buscar `pendente@teste.local`, escolher Liberar e confirmar dentro da própria linha.
5. A conta pendente deve abrir o app após receber a atualização da licença. Se já estiver com o perfil criado, não deve ser necessário recriar login.
6. Criar uma movimentação fictícia, recarregar e conferir a persistência durante a mesma execução dos emuladores.
7. Pelo vendedor, bloquear o cliente e verificar o fechamento do acesso na outra sessão. Reativar e conferir a volta dos dados.
8. Conferir histórico e responsáveis no painel; nenhuma informação financeira aparece ali.
9. Criar uma nova conta de teste com e-mail/senha e verificar o e-mail em Minha conta. Nos emuladores, links de verificação e recuperação aparecem no terminal em vez de serem enviados por e-mail real. Somente usar esses links para contas fictícias.

Google continua disponível. No emulador, o popup usa a simulação de identidade, sem exigir sua conta Google real. A associação de senha em Minha conta usa a mesma identidade/UID e não migra dados para outra conta. A verificação e recuperação por e-mail foram implementadas, mas a entrega real de e-mails exige configuração e validação do provedor no Firebase antes da publicação.

### Modo privacidade

- O ícone de olho no cabeçalho alterna a exibição de valores financeiros. O olho riscado indica que os valores estão ocultos. Com a privacidade ativa, gráficos, barras de progresso e ordenação por valor também ficam indisponíveis. Descrições, categorias, datas e situação de pagamento continuam visíveis.
- Cada conta tem sua preferência neste navegador. A demonstração tem uma preferência própria. O primeiro acesso de cada perfil começa com os valores ocultos, inclusive para quem usava a antiga preferência compartilhada.
- Ao editar um lançamento, cartão ou meta, o formulário mostra os valores reais para permitir a correção. Ao fechar o formulário, as telas de consulta seguem a preferência selecionada.
- O relatório PDF e o backup JSON contêm os valores reais. Com a privacidade ativa, confirme o aviso para baixar o arquivo. A confirmação mantém a preferência das telas.

## Funcionalidades implementadas

Cadastro e recuperação agora têm telas próprias (`#signup` e `#recover`), com retorno ao login e histórico do navegador. Cadastro inclui confirmação de senha e envio de verificação após criar a conta; recuperação pede só e-mail e mostra confirmação neutra, sem revelar existência de contas. Conferidos no emulador: bloqueio de senhas divergentes, recuperação com conta fictícia, retorno pelo botão Voltar e cadastro em 390 px sem transbordamento. Captura em `preview-cadastro.png`.

Em 24/10/2026, a entrada ganhou composição desktop com apresentação e formulário lado a lado (a partir de 1000 px). A gestão ganhou resumo de clientes, busca combinada com filtro de status, tabela e atividade recente em coluna lateral em telas largas (a partir de 1200 px). No celular, mantém formulário único, resumo em duas colunas e clientes em cartões. Conferidos em navegador: entrada e gestão em 1440 px, filtro Bloqueados retornando 1 de 5 contas fictícias, e ausência de transbordamento em 390 px. Prévia em `preview-entrada-desktop.png` e `preview-gestao-desktop.png`.

Ajuste de responsividade: formulários e botões maiores no celular, clientes em cartões abaixo de 768 px, histórico com quebra de linhas, barra de conta sem sobrepor o conteúdo, indicadores em duas colunas e gráfico ajustado à largura. Conferidos login, listagem, busca e confirmação/cancelamento no navegador em 390 px; confirmação também medida em 320 px (botões com 44 px de altura, sem transbordamento horizontal). Em 1280 px, administração permanece em tabela. Captura em `preview-mobile.png`.

- Bloqueio até verificar licença e separação entre erro de rede e acesso não liberado.
- Observador de licença para liberação/bloqueio durante a sessão.
- Login Google, e-mail/senha, cadastro, recuperação e associação de senha à conta atual.
- Perfil comercial criado após e-mail verificado; cadastro sozinho não libera acesso.
- Painel com busca, liberação, bloqueio, reativação e últimos 30 eventos de auditoria.
- Demonstração pública com dados fictícios, alterações apenas na memória e reinício.
- Regras candidatas isoladas, com proibição de autoaprovação e alteração de administradores pelo app.

## Escolhas provisórias e pendências para publicar

Por autorização para avançar durante a ausência do proprietário, foram adotados provisoriamente e-mail/senha como segundo login, autocadastro com verificação e demonstração pública com as telas existentes. Essas escolhas continuam revisáveis.

O WhatsApp ainda não foi informado. Preencher `salesWhatsApp` em `js/settings.js` com país, DDD e número, somente dígitos. Enquanto estiver vazio, o app mostra uma orientação comercial sem link fictício.

Antes de publicar: cadastrar licenças dos compradores atuais pelos UIDs existentes; identificar proprietário e vendedor reais; habilitar e testar e-mail/senha e templates de e-mail no Firebase; validar domínio; executar migração e ativação coordenada de regras e app. O código remoto continua apontando ao projeto original; nenhuma regra nova foi enviada para ele. Não fazer push/deploy deste conjunto sem essa preparação, pois o app novo depende das coleções e regras novas.

## Testes automatizados

Com o ambiente de teste interativo parado:

```powershell
./infra/emulators/validate.ps1 -Access
```

Executa as 60 verificações de permissões e auditoria em emuladores descartáveis e encerra os processos ao terminar. A validação baseline anterior continua disponível sem `-Access`.
