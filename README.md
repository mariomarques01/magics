# Magics: Reino dos Elementos

Puzzle de combinar três com os quatro elementos: **fogo, água, terra e ar**. São 32 fases em quatro mundos.

**Jogar:** https://mariomarques01.github.io/magics/

## Regras

| Combinação | Resultado |
|---|---|
| 4 em linha | Varredura: limpa a linha ou a coluna |
| L ou T | Bomba elemental: explode ao redor |
| 5 em linha | Prisma: elimina um elemento inteiro |
| Especial + especial | Fusão (Vapor, Magma, Nevasca, Tornado de Fogo...) |

Cada obstáculo tem uma fraqueza: fogo derrete gelo, terra quebra pedra, água apaga lava e ar sopra névoa.

Cada elemento tem três formas (por exemplo, Chama, Sol e Rubi de Fogo) que se alternam a cada fase, com efeitos e sons próprios. As regras não mudam.

Vitórias seguidas dão peças especiais no começo da fase (varredura, depois bomba, depois prisma). Quando as jogadas acabam, dá para trocar uma ferramenta por mais 5, uma vez por partida.

### Tabuleiro vivo

Vale em todos os mundos. Além do que cada elemento deixa no chão, gelo quebrado vira poça e lava apagada vira brasa. Duas reações na mesma jogada rendem +1 jogada; três ou mais, +2.

A combinação que o jogador faz deixa marca no chão: Terra planta, Água faz poça, Fogo deixa brasa.

- Fogo na planta: incêndio na mancha inteira, que vira brasa.
- Ar na poça: descarga em todas as poças do tabuleiro.
- Água na brasa: explosão de vapor, que atinge também as casas em volta.

Água e Ar alastram plantas; o Ar alastra brasas. A cada turno uma planta cresce e as brasas esfriam.

## Desenvolvimento

```
npm install
npm run dev      # servidor local
npm test         # regras e fases (um robô confere se todas são vencíveis)
npm run tune     # taxa de vitória simulada; com "-- --write" recalibra jogadas e estrelas
npm run sons     # mede os sons; com "-- pasta" grava em WAV
npm run build
```

- `src/core/`: regras puras, fases e robô de teste
- `src/core/forms.js`: formas dos elementos por fase
- `src/gfx/`: WebGL2 próprio, sem engine. Peças e efeitos são shaders e partículas; `worlds.js` anima os cenários
- `src/assets/w*.webp`: cenários 3D já renderizados (cor e profundidade). Para refazer, com o vite na porta 5199 e o Playwright instalado: `node scripts/cenarios/gerar.cjs` (cenas em `placa.js`)
- `src/view.js`: animação do tabuleiro
- `src/synth.js`: síntese dos sons
- `src/audio.js`: mixagem e música
- `src/main.js`: telas, HUD e entrada

## Publicação

`.github/workflows/pages.yml` roda a cada push e publica no branch `gh-pages`:

- `main` vai para a raiz do site
- outros branches vão para `/preview/<branch>/`, com `/` do nome trocado por `-` (e também para a raiz enquanto não existir `main`)

Configuração única do repositório: **Settings → Pages → Deploy from a branch → `gh-pages` / `(root)`**.
