# Ativação do proprietário em produção

UID indicado diretamente pelo proprietário nesta conversa: `myHrieL7HJMwQmkfGwrU9xW4iBB2`.

Status: documento administrativo criado no Firestore de produção em 24/10/2026 após confirmação explícita do proprietário. UID conferido no Authentication como pertencente à conta Google christian10mine@gmail.com. Gravação e valores conferidos no console em `admins/myHrieL7HJMwQmkfGwrU9xW4iBB2`: role owner, createdBy igual ao UID e createdAt 24/10/2026 10:44:00 UTC-3. Comprovação em `proprietario-criado.png`.

As regras não foram alteradas e o app local permanece nos emuladores. O registro não significa que a integração local com produção ou a leitura do papel pelo aplicativo já esteja habilitada. Nenhum dado financeiro foi alterado.

## Cadastro administrativo previsto

No projeto Firebase real, conferir em Authentication que o UID corresponde à conta desejada. Em Firestore Database, criar o documento `admins/myHrieL7HJMwQmkfGwrU9xW4iBB2` com:

| Campo | Tipo | Valor |
| --- | --- | --- |
| role | string | owner |
| createdBy | string | myHrieL7HJMwQmkfGwrU9xW4iBB2 |
| createdAt | timestamp | Data e hora da criação |

Isso prepara o registro, mas as regras atuais informadas permitem somente operações em `users/{uid}`. O novo painel só poderá consultar o papel administrativo após a ativação coordenada das regras correspondentes. Não substituir as regras atuais apenas para testar esse cadastro.

O papel owner permite administração comercial conforme a especificação. Não concede acesso às finanças de outros usuários. Para usar as finanças próprias sob as novas regras, o proprietário também precisa de uma licença ativa no próprio UID.

## Antes de testar localmente com o banco real

1. Conferir a conta e preparar o documento administrativo no console.
2. Registrar os UIDs dos compradores existentes e preparar suas licenças, incluindo a do proprietário se ele usar o módulo financeiro.
3. Preparar um modo local explícito de conexão ao Firebase real, separado do comando que inicia os emuladores, e revisar o impacto das gravações reais.
4. Validar e ativar regras e transição de forma coordenada; a versão pública antiga também será afetada por qualquer alteração de regras.

O passo 1 foi concluído com autorização nesta conversa. Os passos 2–4 continuam pendentes; não considerar a integração com produção pronta apenas pela existência do documento administrativo.
