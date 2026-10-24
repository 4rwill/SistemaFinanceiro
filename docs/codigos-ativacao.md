# Vendedores e códigos de ativação

O proprietário pode adicionar e remover vendedores no painel de administração, selecionando uma conta já cadastrada. Vendedores não acessam as finanças dos clientes e não gerenciam administradores.

Após a venda, proprietário ou vendedor gera um código de uso único, sem vencimento. É possível vinculá-lo ao e-mail do comprador. O código completo aparece apenas na geração: copie e entregue ao comprador; se perder, cancele e gere outro.

O comprador cria sua conta, confirma o e-mail e escolhe **Tenho um código de ativação**. A ativação consome o código e cria licença e registro de auditoria em uma transação. Duas tentativas simultâneas não conseguem usar o mesmo código. Contas bloqueadas precisam de reativação manual; códigos não removem bloqueios.

Cada vendedor consulta e cancela seus próprios códigos. O proprietário consulta todos. Remover um vendedor invalida os códigos ainda não utilizados dele, mas preserva as licenças já ativadas. A liberação manual de clientes continua disponível.

## Validação

`infra/emulators/validate.ps1 -Activation`: 60 testes de regressão e 30 testes de códigos e equipe aprovados. Incluem concorrência, reutilização, vínculo de e-mail, cancelamento, bloqueios e tentativas de elevar permissões.

## Habilitação no Firebase real

As regras de `infra/production/activation.rules` foram publicadas no projeto `sip-finance` em 24/10/2026, após autorização do proprietário. A publicação foi confirmada pela nova versão ativa no console. A cópia anterior está em `infra/snapshots/firestore-before-activation.rules` e o registro visual em `docs/codigos-regras-publicadas.png`. Elas preservam a transição de acesso dos usuários antigos, tal como as regras anteriormente publicadas. A interface nova continua exigindo licença ativa. Nenhum vendedor foi promovido nem código real gerado nesta publicação.

Para testar localmente com o Firebase real, execute `powershell -ExecutionPolicy Bypass -File .\start-real.ps1` e abra http://127.0.0.1:5174/. Alterações nesse modo afetam o banco real.
