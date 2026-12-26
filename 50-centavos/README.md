# 50 Centavos

Aplicativo mobile-first de microexperiências digitais: humor, curiosidades, mensagens, desafios, criatividade e bem-estar.

## Estado atual

- Catálogo com 30 experiências principais e 1 bônus secreto desbloqueável.
- Conteúdos gratuitos e prévias premium (preço planejado: R$ 0,50).
- Busca, filtros por categoria, favoritos e histórico local.
- Surpresa grátis diária.
- Compartilhamento pelo menu nativo ou WhatsApp.
- Instalação como PWA em navegadores compatíveis.
- Cache offline básico via service worker.
- Interface responsiva e navegação por teclado (Esc fecha a janela).

## Importante

Esta versão não processa pagamentos, não cria contas e não sincroniza dados entre dispositivos. O conteúdo premium é apenas uma prévia; não existe cobrança nem desbloqueio pago ativo. Não anunciar venda até integrar e testar um provedor de pagamento real, com validação no servidor.

Favoritos e histórico ficam no armazenamento local do navegador e podem ser apagados ao limpar os dados do app.

## Publicação na Google Play

O site/PWA não é, por si só, um pacote Android AAB. Para publicar será necessário preparar um wrapper Android (por exemplo, Capacitor ou Trusted Web Activity), gerar e assinar o Android App Bundle, testar em dispositivos reais e concluir as declarações de privacidade, segurança, público-alvo e classificação etária no Play Console.

A política atual da Play exige que novos apps enviados a partir de 31/08/2026 tenham como alvo Android 16 / API 36 ou superior. Contas pessoais novas também podem precisar cumprir teste fechado com 12 participantes por 14 dias antes de solicitar acesso à produção.

## Hospedagem

Projeto estático hospedado no Render. O deploy acompanha a branch `app-50-centavos` e a pasta `50-centavos`.

As alterações publicadas nessa branch devem disparar o deploy automático do serviço; confirme o novo commit no histórico de deploys após cada atualização.
