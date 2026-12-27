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

## Desenvolvimento

```
npm install
npm run dev      # servidor local
npm test         # regras e fases (um robô confere se todas são vencíveis)
npm run tune     # taxa de vitória simulada; com "-- --write" recalibra jogadas e estrelas
npm run build
```

- `src/core/`: regras puras, fases e robô de teste
- `src/gfx/`: WebGL2 próprio, sem engine. Toda a arte e os efeitos são shaders e partículas
- `src/view.js`: animação do tabuleiro
- `src/audio.js`: sons e música sintetizados
- `src/main.js`: telas, HUD e entrada

## Publicação

`.github/workflows/pages.yml` roda a cada push e publica no branch `gh-pages`:

- `main` vai para a raiz do site
- outros branches vão para `/preview/<branch>/`, com `/` do nome trocado por `-` (e também para a raiz enquanto não existir `main`)

Configuração única do repositório: **Settings → Pages → Deploy from a branch → `gh-pages` / `(root)`**.
