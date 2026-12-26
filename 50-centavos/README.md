PORT=10000
DATABASE_URL=postgresql://...
FRONTEND_URL=https://five0-centavos.onrender.com
JWT_SECRET=generate-a-long-random-secret
MP_ACCESS_TOKEN=APP_USR-...
MP_WEBHOOK_SECRET=...
RESEND_API_KEY=re_...
EMAIL_FROM=50 Centavos <contato@seu-dominio.com>


## Contas, carteira e pagamentos

O backend em `backend/` usa Node.js, Express e PostgreSQL. As contas são criadas com e-mail e senha; senhas são armazenadas com hash. A sessão usa cookie HttpOnly. O saldo é mantido em lançamentos no banco, e cada experiência premium é liberada uma única vez por usuário após débito de 1 crédito.

Pacotes atuais:
- 10 créditos: R$ 5,00
- 20 créditos: R$ 10,00
- 50 créditos: R$ 25,00

### Variáveis do backend

Configure no Render: `DATABASE_URL`, `FRONTEND_URL`, `API_PUBLIC_URL`, `JWT_SECRET`, `MP_ACCESS_TOKEN` e `MP_WEBHOOK_SECRET`. Nunca coloque o Access Token do Mercado Pago no frontend ou no Git.

### Antes de abrir vendas

1. Conectar as credenciais de produção do Mercado Pago.
2. Cadastrar o webhook de pagamentos em `https://cinquenta-centavos-api.onrender.com/api/payments/webhook`.
3. Fazer pagamentos de teste e verificar aprovação, rejeição, duplicidade e liberação de créditos.
4. Migrar o banco de teste para um plano persistente com backups e o backend para um plano que não durma.
5. Revisar termos, privacidade e suporte ao usuário.

O banco Free do Render é apenas para testes: expira após 30 dias e não possui backups. Não usar para saldo real de clientes.
