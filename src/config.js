// Ligações externas. Vazio = o jogo funciona só neste aparelho e nada disso aparece na tela.
// Aqui só entram dados públicos: nunca a conta de serviço (JSON com private_key) nem a chave do meio de pagamento.
export const CLOUD = {
  project: '', // identificador do projeto no Firebase, ex.: magics-1a2b3
  key: '', // chave de API da Web (AIza...): é pública, quem protege os dados são as regras do banco
  region: 'southamerica-east1', // São Paulo; a mesma de firebase/functions/index.js
  functions: false, // ranking conferido e, depois, compras: exigem o plano Blaze (com cartão)
  google: '', // ID do cliente OAuth do tipo Web (....apps.googleusercontent.com), para "Entrar com o Google"
};
export const SHOP = { on: false };
// Endereço público do jogo, usado ao compartilhar a partir dos aplicativos
export const SITE = 'https://mariomarques01.github.io/magics/';
