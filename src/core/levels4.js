// Fases 151 a 200, desenhadas à mão; jogadas, metas e estrelas vêm de:  node scripts/calibrar.js --novas
// name: nome; ease: fração de partidas do robô que deve vencer; mix: sorteio das peças; arm: especiais já postas
import { L } from './levelkit.js';

export const INFINITE = [
  // 151
  L(17, [['water', 45], ['earth', 45]], [4000, 9000, 13500], `
    ####....
    ##......
    #.......
    #.......
    ........
    .......#
    ......##
    .#..####`, undefined, {name: 'Folha Caída', ease: 0.62, arm: [[3, 3, 'b']]}),
  // 152
  L(19, [['relic'], ['ice'], ['water', 35]], [6000, 13000, 17000], `
    o......o
    ...22...
    ...22...
    #..22..#
    #..22..#
    ...22...
    ..2222..
    ........`, undefined, {name: 'Tronco Oco', ease: 0.6}),
  // 153
  L(13, [['stone'], ['rune']], [3000, 6500, 9500], `
    ..rrrr..
    .rrrrrr.
    .rrrrrr.
    ###bb###
    ###bb###
    ##....##
    ........
    ........`, 'A parte de baixo só recebe peças novas depois que o caule de pedra se abre.', {name: 'Cogumelo', ease: 0.62, arm: [[0, 1, 'v'], [7, 1, 'v'], [3, 6, 'b']]}),
  // 154
  L(17, [['fog'], ['earth', 40]], [4500, 9500, 13500], `
    ...ff...
    ..ffff..
    .ffffff.
    .f.ff.f.
    ........
    ##....##
    ##....##
    ##....##`, undefined, {name: 'Casa na Árvore', ease: 0.6}),
  // 155
  L(12, [['relic'], ['stone'], ['rune']], [5000, 11500, 17000], `
    .o....o.
    ........
    .bb..bb.
    ...rr...
    .b.rr.b.
    ...rr...
    .r....r.
    r......r`, undefined, {name: 'Raiz Profunda', ease: 0.52, arm: [[3, 1, 'h']]}),
  // 156
  L(20, [['ice'], ['air', 45]], [5000, 11000, 16000], `
    #..22..#
    .2.22.2.
    .2.22.2.
    ..2222..
    ........
    ........
    #......#
    ###..###`, undefined, {name: 'Concha', ease: 0.64}),
  // 157
  L(20, [['seal'], ['water', 60]], [5500, 12500, 18500], `
    ........
    .55...5.
    5555.55.
    .55...5.
    ........
    ........
    ........`, 'Um cardume inteiro de selos de Água: combine Água ao lado e abra vários de uma vez.', {name: 'Cardume', ease: 0.6, arm: [[3, 0, 'h'], [7, 5, 'p']]}),
  // 158
  L(16, [['relic'], ['fog'], ['fire', 35]], [6000, 13000, 18000], `
    ..o..o..
    ........
    .f....f.
    .ff..ff.
    .ffffff.
    ..ffff..
    ........
    #......#`, undefined, {name: 'Navio Afundado', ease: 0.6}),
  // 159
  L(13, [['ice'], ['stone']], [4500, 10500, 16000], `
    ...11...
    ..1..1..
    ...11...
    .b.11.b.
    ...11...
    b..11..b
    bb.11.bb
    ..bbbb..`, undefined, {name: 'Âncora', ease: 0.54, arm: [[1, 1, 'b'], [6, 1, 'b']]}),
  // 160
  L(16, [['rune'], ['ice'], ['water', 45]], [6500, 14000, 19500], `
    rr....22
    rr....22
    ..rr....
    ..rr....
    ....22..
    ....22..
    22....rr
    22....rr`, undefined, {name: 'Maré Dupla', ease: 0.52}),
  // 161
  L(17, [['fog'], ['air', 55]], [7000, 15000, 21000], `
    ....fff.
    ...fff..
    ..fff...
    .ffffff.
    ...fff..
    ..fff...
    .fff....
    .ff.....`, undefined, {name: 'Relâmpago', ease: 0.62}),
  // 162
  L(21, [['relic'], ['earth', 40]], [4500, 10000, 12500], `
    o..##..o
    ...##...
    ........
    ........
    ........
    ...##...
    ..####..
    ..####..`, undefined, {name: 'Asas Abertas', ease: 0.6, arm: [[3, 3, 'h'], [4, 4, 'v']]}),
  // 163
  L(14, [['stone'], ['fog']], [3000, 7000, 11500], `
    bb...ff.
    .b...f..
    ........
    ...##...
    ...##...
    ........
    ..f...b.
    .ff...bb`, undefined, {name: 'Catavento', ease: 0.58}),
  // 164
  L(15, [['rune'], ['stone'], ['air', 60]], [5500, 12000, 17000], `
    r......#
    rr.....#
    .rr.....
    ..rrb...
    ...brr..
    .....rr.
    #.....rr
    #......r`, undefined, {name: 'Escada do Céu', ease: 0.56, arm: [[7, 3, 'v'], [0, 4, 'v']]}),
  // 165
  L(13, [['relic'], ['ice'], ['fog']], [5000, 11000, 16000], `
    ...oo...
    ........
    .1....1.
    1.ffff.1
    1.ffff.1
    .1....1.
    ..1111..
    ........`, undefined, {name: 'Ninho', ease: 0.62}),
  // 166
  L(18, [['lava'], ['fire', 50]], [4500, 10500, 14000], `
    ...ll...
    ........
    ........
    #......#
    ##....##
    #......#
    ........
    ........`, 'A lava nasce no alto. Ataque-a logo, antes que ela feche o caminho.', {name: 'Nascente de Fogo', ease: 0.64}),
  // 167
  L(11, [['stone'], ['lava']], [3500, 7500, 10500], `
    ........
    ........
    ..l..l..
    bbbbbbbb
    ........
    ........
    .l....l.
    ........`, undefined, {name: 'Ponte de Pedra', ease: 0.58, arm: [[2, 5, 'b'], [5, 5, 'b']]}),
  // 168
  L(12, [['lava'], ['rune']], [4000, 9000, 13500], `
    rrrrrr..
    .....r..
    .rrrrr..
    .r......
    .rrrrrr.
    ......r.
    l.....r.
    ll......`, undefined, {name: 'Serpente', ease: 0.56}),
  // 169
  L(15, [['ice'], ['lava'], ['water', 45]], [5500, 12500, 16500], `
    22....22
    ........
    ..l..l..
    ........
    ..2222..
    ........
    l......l
    ........`, undefined, {name: 'Vapor', ease: 0.54}),
  // 170
  L(17, [['seal'], ['lava'], ['fire', 50]], [5000, 11000, 15500], `
    4..##..4
    ........
    ........
    .4.ll.4.
    ........
    ........
    ...##...
    l..##..l`, undefined, {name: 'Dente de Dragão', ease: 0.5, arm: [[3, 1, 'x']]}),
  // 171
  L(23, [['earth', 60], ['air', 60]], [5000, 11500, 16000], `
    ..#..#..
    ...##...
    ........
    #......#
    #......#
    ........
    ...##...
    ..#..#..`, undefined, {name: 'Borboleta', ease: 0.62, arm: [[3, 3, 'p']]}),
  // 172
  L(17, [['seal'], ['rune'], ['earth', 45]], [6000, 13000, 18000], `
    .r.66.r.
    ........
    r.rrrr.r
    6.r..r.6
    6.r..r.6
    r.rrrr.r
    ........
    .r.66.r.`, undefined, {name: 'Vitral', ease: 0.56}),
  // 173
  L(17, [['fog'], ['stone'], ['earth', 45]], [4500, 10500, 15500], `
    .f.f.f.
    f.f.f.f
    .a.a.a.
    .......
    .a.a.a.
    f.f.f.f
    .f.f.f.`, undefined, {name: 'Colmeia', ease: 0.54}),
  // 174
  L(23, [['relic'], ['fire', 40]], [4500, 9500, 14000], `
    ..o..o..
    ........
    #......#
    #..##..#
    ........
    .##..##.
    ........
    ........`, undefined, {name: 'Trilha Perdida', ease: 0.58}),
  // 175
  L(16, [['ice'], ['seal']], [4500, 10000, 15000], `
    ........
    .222222.
    .2.66.2.
    .2....2.
    ........
    ..6..6..
    ..2222..
    ........`, undefined, {name: 'Guardião de Musgo', ease: 0.5, arm: [[0, 0, 'b'], [7, 7, 'b']]}),
  // 176
  L(16, [['relic'], ['stone'], ['fire', 35]], [4500, 10500, 14500], `
    .o..o.
    ......
    .b..b.
    ......
    .bbbb.
    ......
    b.bb.b
    ......`, undefined, {name: 'Torre Estreita', ease: 0.6, arm: [[0, 3, 'h'], [5, 5, 'h']]}),
  // 177
  L(22, [['fire', 60], ['air', 60]], [4500, 10500, 15500], `
    ##...###
    #......#
    ........
    ........
    ........
    ........
    .#.##.#.
    .#.##.#.`, undefined, {name: 'Nuvem Carregada', ease: 0.6, arm: [[2, 3, 's'], [5, 3, 's']]}),
  // 178
  L(17, [['ice'], ['rune'], ['air', 60]], [6500, 14000, 21000], `
    ...22...
    ..2rr2..
    .2rrrr2.
    ..2rr2..
    ...22...
    ....r...
    ...r....
    ....r...`, undefined, {name: 'Pipa', ease: 0.56}),
  // 179
  L(17, [['seal'], ['stone'], ['air', 55]], [5000, 11500, 17500], `
    ..7.....
    ...7..b.
    ....7.bb
    ........
    ........
    ....7.bb
    ...7..b.
    ..7.....`, 'A flecha já está armada: use a peça de linha quando ela atingir mais pedras.', {name: 'Arco e Flecha', ease: 0.54, arm: [[0, 3, 'h']]}),
  // 180
  L(14, [['fog'], ['seal']], [4000, 8500, 13000], `
    ffffffff
    ........
    ..7..7..
    ........
    ..7..7..
    ........
    ffffffff
    ........`, undefined, {name: 'Dois Horizontes', ease: 0.5}),
  // 181
  L(25, [['ice'], ['fire', 45], ['water', 45]], [6500, 14000, 21000], `
    ...22...
    ...22...
    22222222
    ..2222..
    .22..22.
    .2....2.
    ........
    ........`, undefined, {name: 'Estrela-do-Mar', ease: 0.54}),
  // 182
  L(14, [['relic'], ['ice']], [4500, 10000, 14500], `
    ##.oo.##
    #......#
    .22..22.
    2..11..2
    2..11..2
    .22..22.
    #......#
    ##....##`, undefined, {name: 'Pérola', ease: 0.56, arm: [[3, 5, 'h'], [4, 2, 'h']]}),
  // 183
  L(15, [['rune'], ['water', 45], ['earth', 45]], [6000, 13000, 18000], `
    ..rrr...
    .rr.rr..
    ....rr..
    ...rr...
    ..rr....
    ..rr..r.
    ...rrrr.
    ........`, undefined, {name: 'Cavalo-Marinho', ease: 0.68}),
  // 184
  L(19, [['seal'], ['fog'], ['water', 50]], [5500, 12500, 18500], `
    5.ffff.5
    ........
    .f....f.
    .f.55.f.
    .f.55.f.
    .f....f.
    ........
    5.ffff.5`, undefined, {name: 'Tesouro Selado', ease: 0.5}),
  // 185
  L(24, [['ice'], ['stone'], ['water', 40]], [6500, 14000, 20000], `
    .111111.
    11....11
    1......1
    1..bb..1
    1..bb..1
    1......1
    ........
    ........`, undefined, {name: 'Redoma', ease: 0.6, arm: [[3, 6, 'b'], [4, 6, 'b']]}),
  // 186
  L(19, [['lava'], ['earth', 50]], [5000, 11000, 15000], `
    ###ll###
    ##....##
    ##....##
    #......#
    #......#
    ........
    ........
    ........`, undefined, {name: 'Boca do Vulcão', ease: 0.6}),
  // 187
  L(14, [['stone'], ['lava'], ['fire', 50]], [5500, 12000, 16500], `
    a.a.a.a.
    ........
    .l....l.
    ........
    a.a..a.a
    ........
    ........
    ........`, undefined, {name: 'Correntes', ease: 0.54}),
  // 188
  L(12, [['fog'], ['lava']], [5000, 11000, 16000], `
    ..ffff..
    .ff..ff.
    ff.ll.ff
    ff.ll.ff
    .ff..ff.
    ..ffff..
    ........
    l......l`, undefined, {name: 'Olho de Fogo', ease: 0.52, arm: [[3, 7, 'v'], [4, 7, 'v']]}),
  // 189
  L(16, [['relic'], ['stone'], ['lava']], [6000, 13500, 19500], `
    ..o..o..
    ........
    cc....cc
    .cc..cc.
    ........
    ........
    ..l..l..
    ........`, undefined, {name: 'Bigorna', ease: 0.5, arm: [[3, 3, 'b'], [4, 5, 'h']]}),
  // 190
  L(13, [['seal'], ['stone'], ['lava']], [4000, 8500, 13000], `
    4.b..b.4
    ........
    ..l..l..
    ........
    b.4..4.b
    ........
    ........
    ........`, undefined, {name: 'Forja Selada', ease: 0.52, arm: [[0, 7, 'h'], [7, 7, 'b']]}),
  // 191
  L(23, [['earth', 40]], [4500, 10000, 13500], `
    #..##..#
    ........
    ........
    ........
    #......#
    ##....##
    ###..###
    ####.###`, 'Quase não há Terra neste jardim: planeje cada uma.', {name: 'Coração da Floresta', ease: 0.56, mix: '0011233'}),
  // 192
  L(19, [['fog'], ['rune'], ['air', 45]], [9000, 19500, 24500], `
    F..FF..F
    .F....F.
    ..F..F..
    F..FF..F
    F..FF..F
    ..F..F..
    .F....F.
    F..FF..F`, undefined, {name: 'Teia', ease: 0.5}),
  // 193
  L(21, [['relic'], ['water', 45], ['earth', 45]], [5500, 12000, 17000], `
    o..o..o
    .......
    .......
    ...#...
    ..###..
    .......
    .......
    .......`, undefined, {name: 'Três Sementes', ease: 0.54}),
  // 194
  L(17, [['ice'], ['fog'], ['fire', 45]], [6500, 14000, 19500], `
    22...fff
    22....ff
    222....f
    ........
    ........
    f....222
    ff....22
    fff...22`, undefined, {name: 'Espelho Partido', ease: 0.52}),
  // 195
  L(12, [['seal'], ['rune'], ['fog']], [4000, 9000, 15000], `
    r......r
    rr....rr
    .ffffff.
    .f6ff7f.
    .ffffff.
    ...rr...
    ........
    ........`, undefined, {name: 'Coruja', ease: 0.48, arm: [[3, 7, 'b'], [0, 5, 'v']]}),
  // 196
  L(19, [['fire', 150], ['water', 150], ['air', 150]], [11500, 25000, 33000], `
    ##...##
    #.....#
    .......
    .......
    .......
    #.....#
    ##...##`, 'Três elementos, três metas: a Terra não aparece e tudo se combina em cadeia.', {name: 'Trio Perfeito', ease: 0.6, mix: '013'}),
  // 197
  L(15, [['rune'], ['stone'], ['fire', 45]], [7000, 15500, 22000], `
    ..RRRR..
    .R.bb.R.
    R..b...R
    R..bbb.R
    R......R
    .R....R.
    ..RRRR..
    ........`, undefined, {name: 'Relógio de Runas', ease: 0.5, arm: [[3, 6, 's']]}),
  // 198
  L(13, [['relic'], ['fog'], ['lava']], [5500, 12000, 16000], `
    o......o
    ........
    .ff.....
    .fff..l.
    ..fffff.
    ...fff..
    l.......
    ........`, undefined, {name: 'Dragão Adormecido', ease: 0.5}),
  // 199
  L(10, [['relic'], ['ice'], ['seal']], [4500, 10500, 18500], `
    .o....o.
    ........
    4.2..2.5
    ..2222..
    ........
    6.2..2.7
    ..2222..
    ........`, undefined, {name: 'Portões do Infinito', ease: 0.46, arm: [[3, 1, 'x'], [4, 4, 'p']]}),
  // 200
  L(13, [['rune'], ['fog'], ['seal'], ['lava']], [6000, 13500, 21500], `
    4..55..7
    R.R..R.R
    RRRRRRRR
    .F.FF.F.
    ........
    ........
    l.6..6.l
    ........`, 'A última coroa: quatro metas, quatro elementos e nenhuma jogada sobrando!', {name: 'Coroa do Infinito', ease: 0.46, arm: [[3, 5, 'x']]}),
];
