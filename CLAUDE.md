# Magics: Reino dos Elementos

Caderno do jogo: vale para qualquer sessão e para todos os agentes. Leia antes de mexer; o README explica as pastas.

## O jogo
- Quebra-cabeça de combinar elementos: 200 fases em 28 capítulos, com quatro biomas (bosque, recife, céu, vulcão). Seis materiais principais: Fogo, Água, Terra, Ar, Aço e Madeira.
- Alvo principal: celular Android em pé. Também roda no navegador, iPhone e Steam.
- Firebase preparado, mas todo desligado. Só dados públicos no repositório: nunca chaves secretas.

## Quem pede
- O dono do jogo não é técnico e fala português do Brasil. Responda simples e curto: o que mudou, o que foi conferido e o que não foi.
- Ele joga no celular e manda capturas de tela.

## Gostos e decisões do dono
- Nada de fogos de artifício nem confete: os efeitos especiais são dos próprios elementos.
- Efeito não pode ocupar muito da tela, sobretudo na combinação de 3 (a da madeira foi diminuída a pedido dele).
- O efeito de vitória não pode aparecer na partida seguinte.
- Aço e Madeira devem aparecer em bastantes fases.
- Fases todas diferentes, com os biomas alternados.
- Cada capítulo com o seu próprio plano de fundo, sem repetir.
- Na fase 51 ele passava com facilidade e pediu cerca de 10% mais difícil.
- Ao pedir melhoria de efeitos e animações, disse: sem criar modos de jogo.

## Como trabalhar
- Cada ajuste vai para o agente do assunto em `.claude/agents/`: `cenarios`, `dificuldade`, `efeitos`, `fases`, `sons`. Passe o pedido com as palavras do dono e a captura, se houver. Sem agente para o assunto: crie um, avise ou ajuste direto.
- Quando o dono disser algo novo sobre o que gosta ou não gosta, acrescente aqui na mesma entrega.
- JS puro com Vite e WebGL2 próprio, sem engine. Linhas densas; comentários, testes e textos em português.
- Antes de entregar: `npm test`, `npx vite build` e abrir o jogo no navegador olhando a captura. Só um servidor vite por projeto; encerre o seu pelo número do processo.
- Nunca pule, desligue ou afrouxe um teste para passar.
