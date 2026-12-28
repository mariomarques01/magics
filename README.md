# Magics: Reino dos Elementos

Puzzle de combinar três com os quatro elementos: **fogo, água, terra e ar**. São 100 fases em doze capítulos, mais um desafio novo por dia.

**Jogar:** https://mariomarques01.github.io/magics/

## Regras

| Combinação | Resultado |
|---|---|
| 4 em linha | Varredura: limpa a linha ou a coluna |
| Quadrado de 4 | Essência: dispara até o que falta para vencer |
| L ou T | Bomba elemental: explode ao redor |
| 5 em linha | Prisma: elimina um elemento inteiro |
| Especial + especial | Fusão (Vapor, Magma, Nevasca, Tornado de Fogo...) |

Cada obstáculo tem uma fraqueza: fogo derrete gelo, terra quebra pedra, água apaga lava e ar sopra névoa.

Cada elemento tem três formas (por exemplo, Chama, Sol e Rubi de Fogo) que se alternam a cada fase, com efeitos e sons próprios. As regras não mudam.

Vitórias seguidas dão peças especiais no começo da fase (varredura, depois bomba, depois prisma). Quando as jogadas acabam, dá para trocar uma ferramenta por mais 5, uma vez por partida.

### Dentro da partida

- **Essência**: esfera de vidro com um elemento dentro. Ao combinar, sacode as casas ao lado e o elemento dispara até o melhor alvo para o objetivo. Trocada com uma varredura ou bomba, leva a peça junto; com outra essência, saem três; com o prisma, um elemento inteiro se solta.
- **Poderes elementais** (fase 4 em diante): cada peça destruída enche o medalhão do elemento (45 enchem). Cheio, o jogador escolhe uma casa e o elemento cai sobre ela: explosão 3x3, sem gastar jogada, que acende reações e marca o chão.
- **Peça radiante** (fase 8 em diante): brilha por 4 jogadas; combinada a tempo, vale meio poder.

No teclado, 1 a 4 escolhem o poder; no controle, RB alterna entre os prontos. Cada mecânica é explicada uma vez, quando aparece.

### Capítulos, desafio do dia e evento

- Fases 33 em diante: **nascentes**, que não quebram e vertem planta, poça ou brasa em volta. Fases 65 em diante: **selos**, que só quebram com reação (incêndio, descarga ou vapor).
- Depois de 3 derrotas na mesma fase, o jogador recebe +3 jogadas; depois de 6, +5.
- **Desafio do dia**: tabuleiro definido pela data, igual para todos, sem ferramentas. Dias seguidos rendem prêmios.
- **Evento da semana**: um elemento por semana; cada peça dele destruída vale um ponto.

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
node scripts/calibrar.js # recalibra objetivos, jogadas e estrelas depois de mudar uma regra
npm run curva    # taxa de vitória para iniciante, médio e bom ("-- --diarios" para os desafios)
npm run fases    # recria as fases 33 a 100
npm run desafios # recria os 140 desafios diários
npm run nuvem    # refaz a cópia das regras usada pelo servidor
npm run sons     # mede os sons; com "-- pasta" grava em WAV
npm run build
```

- `src/core/`: regras puras, fases e robô de teste
- `src/core/daily.js`: desafio do dia, evento da semana e conferência de partidas
- `src/core/merge.js`: união de progressos e código de backup
- `src/core/forms.js`: formas dos elementos por fase
- `src/gfx/`: WebGL2 próprio, sem engine. Peças e efeitos são shaders e partículas; `worlds.js` anima os cenários
- `src/assets/w*.webp`: cenários 3D já renderizados (cor e profundidade). Para refazer, com o vite na porta 5199 e o Playwright instalado: `node scripts/cenarios/gerar.cjs` (cenas em `placa.js`)
- `src/view.js`: animação do tabuleiro
- `src/synth.js`: síntese dos sons
- `src/audio.js`: mixagem e música
- `src/main.js`: telas, HUD e entrada
- `src/platform.js`: diferenças entre navegador, Android, iPhone e Steam

## Instalar pelo navegador (PWA)

O site é um aplicativo instalável e abre sem internet depois da primeira visita. No Android e no computador aparece **Instalar jogo** na abertura e em Opções; no iPhone o mesmo botão mostra o passo a passo (Compartilhar > Adicionar à Tela de Início).

- `src/sw.js`: guarda o jogo no aparelho. O `npm run build` preenche a lista de arquivos e grava `dist/sw.js`
- `src/pwa.js`: convite, atualização e botão voltar. Versão nova entra sozinha na tela de abertura, nunca no meio de uma partida
- Só funciona na versão compilada: teste com `npm run build && npm run preview`
- `node scripts/icones.cjs --web` refaz os ícones; `public/telas/` são as imagens do convite de instalação

## Aplicativos, nuvem e cobrança

- [Android, iPhone e Steam](docs/lojas.md)
- [Nuvem e cobrança](docs/nuvem-e-cobranca.md)

## Publicação

`.github/workflows/pages.yml` roda a cada push e publica no branch `gh-pages`:

- `main` vai para a raiz do site
- outros branches vão para `/preview/<branch>/`, com `/` do nome trocado por `-` (e também para a raiz enquanto não existir `main`)

Configuração única do repositório: **Settings → Pages → Deploy from a branch → `gh-pages` / `(root)`**.
