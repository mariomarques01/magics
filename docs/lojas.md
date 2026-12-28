# Android, iPhone e Steam

É um jogo só. `src/platform.js` cuida das diferenças; as pastas `android/`, `ios/` e `desktop/` embalam o mesmo código.

| | Android | iPhone | Steam |
|---|---|---|---|
| Projeto | `android/` (Capacitor) | `ios/` (Capacitor) | `desktop/` (Electron) |
| Progresso | Cópia no aparelho | Cópia no aparelho | `progresso.json`, pronto para Steam Cloud |
| Controles | Toque, botão voltar | Toque | Mouse, teclado e controle |
| Extras | Vibração, compartilhar | Vibração, compartilhar | F11 tela cheia, 10 conquistas |

Teclado: setas movem, Enter escolhe, seta troca, Esc volta. Controle: direcional, A, B e Start.

## Gerar os aplicativos sem instalar nada

No GitHub: **Actions → Compilar aplicativos → Run workflow**. No fim, baixe em *Artifacts*:

- `magics-android`: APK de teste, que instala direto no celular
- `magics-iphone-simulador`: só abre no simulador de um Mac
- `magics-windows`, `magics-linux`, `magics-mac`

No computador (Node 24): `npm run android`, `npm run ios` (só em Mac com Xcode), `npm --prefix desktop install` e `npm run desktop`.

## Decida antes de publicar

**O identificador `io.github.mariomarques01.magics` não pode mudar depois da primeira publicação.** Se for usar outro nome ou domínio, troque em `capacitor.config.json`, `android/app/build.gradle` (duas linhas), a pasta e o pacote de `MainActivity.java`, o projeto do Xcode e `desktop/package.json`. Confira também se o nome "Magics" está livre nas lojas e como marca.

## Android

1. Crie a conta no [Google Play Console](https://play.google.com/console).
2. Conta pessoal criada após 13/11/2023 precisa de [teste fechado com 12 pessoas por 14 dias seguidos](https://support.google.com/googleplay/android-developer/answer/14151465?hl=en). Comece a reunir testadores já.
3. Crie a chave de assinatura e **guarde cópia fora do computador**:
   `keytool -genkeypair -v -keystore magics.jks -alias magics -keyalg RSA -keysize 2048 -validity 10000`
4. Em *Settings → Secrets → Actions*, cadastre `ANDROID_KEYSTORE_BASE64` (o arquivo em base64), `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` e `ANDROID_KEY_PASSWORD`. A compilação passa a gerar também o `.aab` da loja. Nunca coloque a chave no repositório.

## iPhone

1. Assine o [Apple Developer Program](https://developer.apple.com/programs/whats-included/), US$ 99 por ano.
2. Num Mac com Xcode: `npm run ios`, escolha sua equipe em *Signing*, depois *Product → Archive* e envie ao TestFlight. Sem Mac, dá para automatizar com certificado e chave da App Store Connect nos segredos do GitHub; isso ainda não está feito.
3. Leia as [regras de revisão](https://developer.apple.com/app-store/review/guidelines/). Jogos embalados da web são avaliados com atenção; vibração, uso sem internet e compra nativa ajudam. O programa para pequenos negócios anuncia comissão de 15%: confirme as condições ao se inscrever.

## Steam

1. Crie a conta no Steamworks e pague a [taxa de US$ 100 por jogo](https://partner.steamgames.com/doc/gettingstarted/appfee), devolvida após US$ 1.000 de receita.
2. Coloque o número recebido em `desktop/steam.json`: `{ "appId": 123456 }`. Sem ele o jogo roda, mas sem conquistas.
3. Cadastre as conquistas com os mesmos códigos de `src/core/achievements.js`.
4. Em *Steam Cloud*, use Auto-Cloud para `progresso.json`: `%APPDATA%/Magics` (Windows), `~/.config/Magics` (Linux), `~/Library/Application Support/Magics` (Mac). Confirme o caminho no primeiro teste.
5. A integração usa `steamworks.js`, que não é atualizada desde 2024. Ela só carrega com `appId` e ainda não foi testada com a Steam aberta.
6. A versão de Mac precisa de assinatura da Apple para abrir sem aviso. Sugiro lançar primeiro em Windows e Linux/Steam Deck.

## Comum às três

- Política de privacidade publicada num endereço (obrigatória antes de ligar a nuvem)
- Capturas de tela, vídeo, descrição e classificação indicativa
- Teste em aparelhos reais: um Android simples, um iPhone e um Steam Deck, se possível

Ícones e telas de abertura saem de `node scripts/icones.cjs` (com o vite na porta 5199).

## Ordem sugerida

1. APK de teste no seu celular, para medir desempenho de verdade
2. Teste fechado no Android com 12 pessoas, por 14 dias
3. Nuvem e compras, com base no que os testadores disserem
4. Steam
5. iPhone
