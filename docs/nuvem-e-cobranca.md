# Nuvem e cobrança: o que está pronto e como ligar

A nuvem usa o **Firebase** e está **desligada** até você preencher `src/config.js`. Desligada, o jogo funciona como sempre, com o progresso no aparelho.

## O que já está no código

| Parte | Onde | Plano | Situação |
|---|---|---|---|
| Salvar e juntar progresso | `src/cloud.js`, `src/core/merge.js` | Grátis (Spark) | Testado nos emuladores |
| Regras de acesso do banco | `firebase/firestore.rules` | Grátis | Testadas nos emuladores |
| Apagar a própria conta | `src/cloud.js`, função `apagarConta` | Grátis; com funções, apaga também ranking e compras | Testado nos emuladores |
| Ranking do dia (o servidor refaz a partida) | `firebase/functions`, função `placar` | **Blaze (com cartão)** | Testado nos emuladores |
| Entrar com o Google | `src/platform.js` | Grátis | Nuvem testada nos emuladores; **falta instalar o complemento e testar num Android** |
| Entrega de compras, sem duplicar | `src/shop.js`, coleção `purchases` | **Blaze** | Testado; **falta a integração com o pagamento e a tela da loja** |

Nada disso rodou ainda num projeto Firebase de verdade, porque ele não existe.

## Ligar o progresso na nuvem (plano grátis, sem cartão)

1. Publique antes a política de privacidade e responda ao formulário de segurança de dados do Play Console.
2. Crie o projeto em [console.firebase.google.com](https://console.firebase.google.com).
3. Em **Authentication**, ligue o provedor *Anônimo*.
4. Em **Firestore Database**, crie o banco `(default)` em `southamerica-east1` (São Paulo), no modo de produção. A região não muda depois.
5. Na pasta do jogo: `npx firebase-tools login`, `npx firebase-tools use --add` e `npx firebase-tools deploy --only firestore:rules`.
6. Em *Configurações do projeto*, registre um app da Web e copie `projectId` e `apiKey` para `CLOUD.project` e `CLOUD.key`. Essa chave é pública; os dados são protegidos pelas regras. O arquivo de **conta de serviço** nunca entra no repositório.

## Entrar com o Google no Android

Sem isso o jogo salva na nuvem, mas o jogador só leva o progresso a outro aparelho pelo código.

1. Em **Authentication**, ligue o provedor *Google* e copie o ID do cliente **Web** para `CLOUD.google`.
2. Registre o app Android `io.github.mariomarques01.magics` com o SHA-1 da sua chave **e** o da assinatura do Google Play (Play Console, *Integridade do app*). Sem o segundo, o login falha só na versão da loja.
3. Instale o complemento: `npm i @capgo/capacitor-social-login`. Em `capacitor.config.json`, dentro de `plugins`, deixe só o Google, senão o SDK do Facebook vai junto:
   `"SocialLogin": { "providers": { "google": true, "facebook": false, "apple": false, "twitter": false } }`
4. `npx cap sync android` e teste num aparelho. O botão aparece em *Opções > Meu progresso*.

## Ligar o ranking (plano Blaze, com cartão)

1. Mude o projeto para o Blaze e crie um **alerta de orçamento**. Ele avisa, mas não corta o gasto; as funções têm limite de 3 cópias ao mesmo tempo (`maxInstances`).
2. `npm --prefix firebase/functions install` e `npx firebase-tools deploy --only functions`.
3. Mude `CLOUD.functions` para `true`.

Depois de mudar regras do tabuleiro ou desafios, rode `npm run nuvem` e publique as funções de novo.

Jogadores anônimos não são apagados sozinhos. Ao limpar, não apague quem tem compras.

## Testar sem projeto nem conta

```
npm --prefix firebase/functions install
npx firebase-tools emulators:exec --project demo-magics "node firebase/teste.mjs"
```

A versão atual da ferramenta pede Java 25; com o Java 21, use `npx firebase-tools@14`.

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
2. A loja avisa **o servidor**, que confere a assinatura e grava em `purchases/<loja>_<número do pedido>` com `uid`, `product` e `status: 'paid'`. O nome do documento impede que o mesmo pedido valha duas vezes.
3. O jogo sincroniza e `credit()` entrega os itens uma única vez.

O jogo nunca decide sozinho que uma compra foi paga. Reembolso marca `refunded`; hoje isso impede novas entregas, mas não retira itens já entregues.

### Falta decidir

1. Pessoa física ou CNPJ para receber (converse com um contador sobre imposto e nota).
2. Preços dos três pacotes: bolsa (3 de cada), baú (10 de cada) e apoiador (25 de cada).
3. Se haverá anúncios. Sugiro que não no lançamento.
