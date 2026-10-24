# Registro de decisões: controle de acesso ao S.I.P Finance

Data: 15/10/2026  
Status: decisões registradas; implementação local iniciada em 18/10/2026, sem publicação.

Entrega testável: [teste-local.md](teste-local.md). Para avançar durante a ausência do proprietário, foram adotados provisoriamente e-mail/senha, autocadastro com verificação e demonstração pública. Contato comercial real e migração dos compradores continuam pendentes.

Plano de implementação iniciado em 17/10/2026: [plano-controle-de-acesso.md](plano-controle-de-acesso.md). O plano identifica tarefas, critérios de conclusão e dependências das decisões pendentes.

## Objetivo

Permitir o uso completo do sistema apenas por compradores autorizados, mantendo a venda fora do aplicativo. Quem ainda não comprou deve encontrar uma apresentação ou prévia simulada do produto e um caminho para falar com o vendedor.

## Decisões confirmadas

| Tema | Decisão |
| --- | --- |
| Responsáveis pelo acesso | O proprietário e o vendedor poderão administrar a liberação dos clientes. |
| Permissões do vendedor | Confirmado em 18/10/2026: pode liberar, bloquear e reativar clientes; não acessa finanças dos clientes nem cria administradores. |
| Validade | As licenças não terão data de vencimento nesta primeira versão. |
| Pagamento | Não haverá cobrança ou integração de pagamento dentro do aplicativo nesta etapa. |
| Cadastro e autorização | Ter uma conta não deve conceder automaticamente o acesso completo; será necessário verificar a autorização de compra. |
| Experiência antes da compra | Oferecer uma prévia do aplicativo com dados simulados. Os detalhes dessa experiência ainda serão definidos. |
| Login | Melhorar a experiência de entrada e oferecer alternativa ao Google. O método adicional ainda será escolhido. |
| Contato comercial | Um contato único de vendas, pois há apenas um vendedor atualmente. |
| Clientes existentes | O proprietário reunirá a pequena lista de compradores atuais para registrar suas autorizações antes de ativar o bloqueio. |
| Firebase | O proprietário tem acesso ao console e poderá consultar as configurações e regras atuais. |

## Contexto técnico observado

- O projeto usa HTML, CSS e JavaScript, com Firebase Authentication e Cloud Firestore.
- O login atual é feito com Google.
- Os dados financeiros são lidos e gravados em `users/{uid}`.
- As regras publicadas do Firestore ainda não foram consultadas; não é possível concluir a proteção atual apenas pelo código local.
- O proprietário informou o endereço https://4rfinancehub.netlify.app/ em 17/10/2026, identificando a hospedagem na Netlify. O site foi aberto no navegador; configuração de publicação e branch continuam pendentes.

## Diretrizes propostas para o plano

Estas diretrizes orientam o próximo planejamento e ainda não representam funcionalidades implementadas.

- Separar autenticação (identidade da pessoa) de autorização (licença de uso).
- Manter licenças separadas dos dados financeiros e vinculadas à identidade do usuário.
- Proteger o acesso também nas regras do Firestore; bloquear apenas a interface não é suficiente.
- Impedir que clientes alterem a própria licença ou concedam privilégios administrativos.
- Definir permissões do proprietário e do vendedor, incluindo quem pode bloquear clientes e quem pode conceder acesso administrativo.
- Usar dados fictícios na demonstração, sem expor informações de clientes nem gravar a demonstração como dados financeiros reais.
- Preservar os identificadores e os dados dos compradores atuais durante a transição.
- Prever associação de métodos de login à mesma conta, evitando criar contas e históricos separados para a mesma pessoa.
- Tratar falhas de conexão ou de verificação de licença de forma distinta de uma licença não autorizada.

## Pontos pendentes antes de fechar a implementação

1. Definir o método adicional de login: e-mail e senha, link por e-mail ou outra opção.
2. Detalhar o fluxo: o comprador será previamente cadastrado pelo administrador, fará o próprio cadastro ou haverá ambas as opções? A resposta inicial indica interesse em cadastro e bloqueio sem autorização, mas a sequência exata ainda precisa ser definida.
3. Definir se a demonstração será pública, acessível sem login, e quais funcionalidades poderão ser experimentadas.
4. Permissões comerciais do vendedor confirmadas em 18/10/2026; identificar sua conta para acesso ao painel. Especificação em [especificacao-licencas.md](especificacao-licencas.md).
5. Informar o contato comercial e o texto da mensagem de venda.
6. Reunir os e-mails dos compradores atuais e identificar as contas administrativas.
7. Confirmar a hospedagem e consultar as regras atuais do Firestore e os provedores habilitados no Firebase Authentication.

## Sequência sugerida para o futuro plano

1. Conferir Firebase, hospedagem e fluxo atual de login e carregamento de dados.
2. Fechar os pontos de produto pendentes e definir os registros de licença e permissões.
3. Planejar login, demonstração, tela de acesso não liberado e administração de clientes.
4. Preparar as autorizações dos compradores atuais e a ordem de publicação das mudanças.
5. Validar os cenários de comprador autorizado, visitante, conta sem licença, usuário bloqueado e administrador, incluindo tentativas de acesso direto ao banco.
6. Publicar de forma coordenada e verificar o acesso dos clientes existentes.

## Fora do escopo inicial

- Mensalidades e renovação automática.
- Checkout e confirmação automática de pagamento.
- Contatos e links comerciais distintos por vendedor.
- Implementação nesta etapa de registro.
