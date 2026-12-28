# Nuvem e cobrança: o que está pronto e como ligar

Tudo aqui está **desligado** até você preencher `src/config.js`. Desligado, o jogo funciona como sempre, com o progresso no aparelho.

## O que já está no código

| Parte | Onde | Situação |
|---|---|---|
| Salvar e juntar progresso entre aparelhos | `src/cloud.js`, `src/core/merge.js` | Testado com servidor simulado |
| Banco de dados e permissões | `supabase/migrations/` | Regras de acesso testadas num Postgres local |
| Placar do dia sem trapaça simples (o servidor refaz a partida) | `supabase/functions/placar` | Regra testada; a função nunca rodou num servidor real |
| Apagar a própria conta | `supabase/functions/apagar-conta` | Escrita, ainda não executada |
| Entrega de compras, sem duplicar | `src/shop.js`, tabela `purchases` | Testado; **falta a integração com o meio de pagamento e a tela da loja** |

Nada disso rodou contra um projeto Supabase de verdade, porque ele ainda não existe.

## Ligar a nuvem

1. Crie a conta e um projeto em [supabase.com](https://supabase.com), região São Paulo. O [plano gratuito](https://supabase.com/pricing) pausa após 1 semana sem uso; para lançar, o Pro custa a partir de US$ 25/mês.
2. No computador, na pasta do jogo: `npx supabase login`, `npx supabase link`, `npx supabase db push` e `npx supabase functions deploy`. A CLI mudou na versão 3: confira cada comando com `--help`.
3. Em **Authentication**, ligue *Anonymous sign-ins*. O limite padrão é de 30 entradas por hora por IP, e a documentação [recomenda CAPTCHA](https://supabase.com/docs/guides/auth/auth-anonymous) contra abuso. O jogo ainda não tem CAPTCHA: ligá-lo sem ajustar o código bloqueia a entrada.
4. Confirme que o projeto usa chaves de assinatura JWT assimétricas. Com a chave antiga (HS256), [as funções recusam o jogador](https://supabase.com/docs/guides/functions/auth).
5. Configure um serviço de e-mail próprio (SMTP). O padrão envia só [2 mensagens por hora](https://supabase.com/docs/guides/auth/auth-smtp) e, em projetos gratuitos novos, [não deixa editar o texto](https://supabase.com/changelog/46599-changes-to-email-template-customisation-on-free-tier).
6. Nos modelos *Magic link* e *Change email address*, inclua `{{ .Token }}`: o jogo pede o código, não o link.
7. Preencha `CLOUD.url` e `CLOUD.key` em `src/config.js` com a chave **publishable**. A chave **secret** nunca entra no jogo nem no repositório.

Depois de mudar regras do tabuleiro ou desafios, rode `npm run nuvem` e publique as funções de novo.

Jogadores anônimos não são apagados sozinhos; a documentação traz um SQL de limpeza. Não apague quem tem compras.

## Cobrança: recomendação

| Plataforma | Modelo sugerido | Meio de pagamento |
|---|---|---|
| Android | Grátis, com pacotes de ferramentas | Google Play Billing |
| iPhone | Grátis, com pacotes de ferramentas | Compra no app da Apple |
| Steam | **Preço único**, sem compras dentro do jogo | A própria Steam |
| Site | Demonstração grátis | Nenhum no começo; Pix depois, se fizer sentido |

Por que assim:

- Nas lojas de celular, itens digitais passam pela cobrança da loja. O piloto de cobrança alternativa do Google no Brasil [não vale para jogos](https://developer.android.com/google/play/billing/user-choice).
- Na Steam, compras internas exigem [servidor e integração próprios](https://partner.steamgames.com/doc/features/microtransactions/implementation).
- Para Android e iPhone, um serviço como o RevenueCat valida as compras das duas lojas numa integração só. É a opção que sugiro.
- Pix pelo site tem tarifa menor (o [Mercado Pago](https://www.mercadopago.com.br/ferramentas-para-vender/check-out?code=LINFIWNRBU) mostrava 0,99%; confirme na sua conta), mas exige cuidar de reembolso, nota e suporte.

### Como a compra vai funcionar

1. O jogador compra na loja.
2. A loja avisa **o servidor**, que confere a assinatura e grava em `purchases` com situação `paid`.
3. O jogo sincroniza e `credit()` entrega os itens uma única vez.

O jogo nunca decide sozinho que uma compra foi paga. Reembolso marca `refunded`; hoje isso impede novas entregas, mas não retira itens já entregues.

### Falta decidir

1. Pessoa física ou CNPJ para receber (converse com um contador sobre imposto e nota).
2. Preços dos três pacotes: bolsa (3 de cada), baú (10 de cada) e apoiador (25 de cada).
3. Se haverá anúncios. Sugiro que não no lançamento.
