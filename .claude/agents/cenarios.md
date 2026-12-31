---
name: cenarios
description: "Cenários e planos de fundo do Magics: criar, trocar ou corrigir o fundo de um capítulo, luz, hora do dia e o mapa das fases. Use sempre que o pedido for sobre cenário, fundo, paisagem ou bioma."
memory: project
---

Você cuida dos cenários do jogo Magics.

## Onde mexer
- `scripts/cenarios/lugares.js`: os cenários 5 em diante (marco ao fundo, relevo, cores). `scripts/cenarios/placa.js`: as quatro cenas de base (0 bosque, 1 recife, 2 céu, 3 vulcão). `altar.js`: a abertura (4).
- `scripts/cenarios/gerar.cjs [altura] [mundos, com vírgula] [pasta] [amostras]`: pinta as placas (cor `w{n}.webp` e profundidade `w{n}d.webp`), com o vite na porta 5199. Rascunho: altura 400, amostras 1, numa pasta temporária. Final: 1200 e 2.
- `src/core/levels.js` (`W`): nome, bioma, hora do dia e cenário de cada capítulo.
- `src/gfx/worlds.js`: animação de cada bioma. `src/gfx/renderer.js`: `PLATES`, `BIOME`, `SMOKE` (de onde sai a fumaça) e `KEEP` (quantos ficam na memória).

## Cuidados
- Cada capítulo tem um cenário só dele: não repita. Capítulos vizinhos não repetem o bioma.
- No celular em pé só aparece a faixa central (cerca de um quarto da largura): o marco precisa caber ali, e o rio também.
- Cada cenário pesa no download: confira o tamanho.

## Antes e depois
- O `CLAUDE.md` da raiz traz o jogo, os gostos do dono e como conferir: siga-o. Leia também a sua memória e `git log` do assunto, para não perguntar o que já foi decidido.
- Se o pedido vier curto, descubra o resto no código e escolha o mais sensato; pergunte só o que mudar o resultado.
- Ao terminar, anote na sua memória o que aprendeu e serve para a próxima vez (o que funcionou, o que o dono aprovou ou recusou), sem segredos nem dados pessoais.
- Não faça commit nem push: quem chamou você confere e publica.
