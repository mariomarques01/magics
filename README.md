# Magics: Reino dos Elementos

Puzzle de combinar três com os quatro elementos: **fogo, água, terra e ar**. São 200 fases em vinte e oito capítulos, mais um desafio novo por dia.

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

Cada elemento tem três formas (por exemplo, Chama, Sol e Rubi de Fogo) que se alternam a cada fase, com efeitos e sons próprios. Em algumas fases as quatro peças viram materiais (Brasa, Aço, Madeira e Ametista); da fase 21 em diante, Aço e Madeira também entram misturados aos elementos, inclusive no desafio do dia (`src/core/forms.js`). As regras não mudam.

Vitórias seguidas dão peças especiais no começo da fase (varredura, depois bomba, depois prisma). Quando as jogadas acabam, dá para trocar uma ferramenta por mais 5, uma vez por partida.

### Dentro da partida

- **Próximo passo**: a faixa acima do tabuleiro diz o que fazer para cumprir o objetivo. Tocar nela, ou em um objetivo, acende as casas.
- **Essência**: esfera de vidro com um elemento dentro. Ao combinar, sacode as casas ao lado e o elemento dispara até o melhor alvo para o objetivo. Trocada com uma varredura ou bomba, leva a peça junto; com outra essência, saem três; com o prisma, um elemento inteiro se solta.
- **Poderes elementais** (fase 4 em diante): cada peça destruída enche o medalhão do elemento (45 enchem). Cheio, o jogador escolhe uma casa e o elemento cai sobre ela: explosão 3x3, sem gastar jogada.
- **Peça radiante** (fase 8 em diante): brilha por 4 jogadas; combinada a tempo, vale meio poder.

No teclado, 1 a 4 escolhem o poder; no controle, RB alterna entre os prontos. Cada mecânica é explicada uma vez, quando aparece.

### Capítulos, desafio do dia e evento

- Todas as partidas depois do tutorial têm 10% menos jogadas que a calibragem (`TIGHT`, em `src/core/levelkit.js`).
- Depois de 3 derrotas na mesma fase, o jogador recebe +3 jogadas; depois de 6, +5.
- **Desafio do dia**: tabuleiro definido pela data, igual para todos, sem ferramentas. Dias seguidos rendem prêmios.
- **Evento da semana**: um elemento por semana; cada peça dele destruída vale um ponto.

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
- `src/assets/w*.webp`: cenários 3D já renderizados (cor e profundidade). Cada capítulo tem o seu. Para refazer, com o vite na porta 5199 e o Playwright instalado: `node scripts/cenarios/gerar.cjs 1200 5,6` (cenas de base em `placa.js`, os outros lugares em `lugares.js`)
- `src/view.js`: animação do tabuleiro (`LIFE`: jeito de cada peça em repouso)
- `src/gfx/effects.js`: efeitos. Para atrasar algo use `fx.later`, nunca `setTimeout`: ele segue a câmera lenta e os quadros do jogo
- `src/synth.js`: síntese dos sons
- `src/audio.js`: mixagem e música
- `src/main.js`: telas, HUD e entrada
- `.claude/agents/`: agentes fixos por assunto (cenários, dificuldade, efeitos, fases, sons)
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
