// Catálogo da loja. Desligada (SHOP.on em config.js) até existir servidor e meio de pagamento.
// O preço que vale é o do servidor; aqui fica o que cada produto entrega.
export const PRODUCTS = {
  bolsa: { name: 'Bolsa de ferramentas', gives: { hammer: 3, wind: 3, tide: 3 } },
  bau: { name: 'Baú de ferramentas', gives: { hammer: 10, wind: 10, tide: 10 } },
  apoio: { name: 'Pacote de apoiador', gives: { hammer: 25, wind: 25, tide: 25 } },
};
// entrega cada compra uma única vez, mesmo com vários aparelhos ou sincronizações
export function credit(save, purchases) {
  const done = new Set(save.paid ?? []); let n = 0;
  for (const { id, product } of purchases ?? []) {
    const p = PRODUCTS[product]; if (!p || done.has(id)) continue;
    for (const [k, v] of Object.entries(p.gives)) save.boosters[k] = (save.boosters[k] || 0) + v; done.add(id); n++;
  }
  save.paid = [...done]; return n;
}
