# 使い方

## 1. 必要なもの

- Meta Quest 3（VR で見るとき）。PC のブラウザだけでも見られます。
- Node.js 18 以降
- OpenSSL（Git for Windows に付属のもので動きます）
- インターネットへの接続（VR180 の画像を読み込むため）

## 2. 準備

```shell
npm install --omit=dev   # three.js（0.170.0）を node_modules に取得
npm run setup            # three.js の使う部分を vendor/three にコピー
npm run cert             # LAN 用の自己署名証明書を certs/ に作る
npm start                # https://<この PC の IP>:8443/ で配信
```

- WebXR は安全な接続（HTTPS か localhost）でしか動きません。そのため、Quest 3 から見るときは HTTPS で配信します。
- PC の IP アドレスが変わったら、`npm run cert` をもう一度実行します。
- Windows のファイアウォールの確認が出たら、Node.js の受信（ポート 8443）を許可します。
- `certs/` には秘密鍵が入ります。Git には含めません（`.gitignore` に入っています）。

## 3. Quest 3 で見る

1. PC と Quest 3 を同じネットワークにつなぎます。
2. `npm start` が表示する `https://192.168.x.x:8443/` を、Quest 3 のブラウザで開きます。
3. 自己署名の証明書なので警告が出ます。「詳細」から進みます（初回だけ）。
4. 画面の下の「ENTER VR」を押します。

はじめの場所は「正門の前」です。

### 操作

| 操作 | はたらき |
|---|---|
| 右手で指さしアイコンを指して引き金 | その場所へ移動 |
| 右手の B ボタン | 1 つ前の場所へ戻る |
| 左手の Y ボタン | 図を出す / しまう |
| 左手の X ボタン | 図を順に切り替える（野外 → 1F → 2F） |
| 図の右下の「野外・1F・2F」を右手で指して引き金 | 図を選んで切り替える |
| 図の赤丸を右手で指して引き金 | その場所へ一気に移動 |

- 指さしアイコンは、今の場所から見えていて、歩いて行ける所に出ます。指すとオレンジになり、行き先の名前が出ます。
- 左手の図の赤丸は移動できる場所、青い印は今いる場所と向きです。
- 行き止まりの場所にはアイコンがありません。B ボタンで戻るか、図から移動します。

### VR180 について

- 画像があるのは前の半分（左右 180°・上下 180°）だけです。後ろは暗くなります。
- 画像の正面は、いつも「ENTER VR」を押したときの正面に合わせています。ずれたときは、Quest の Meta ボタンを長押しして
  正面をリセットします。
- 見回すことはできますが、体を動かしても景色は動きません。気分が悪くなったら、すぐに外して休んでください。

## 4. PC で見る

```shell
npm run start:http   # http://localhost:8080/
```

| 操作 | はたらき |
|---|---|
| ドラッグ | 見回す |
| クリック | アイコン・図の赤丸へ移動 |
| Backspace | 1 つ前の場所へ戻る |
| M | 図を切り替える |
| H | 図を出す / しまう |

アドレスに `?scene=<地点の名前>` を付けると、その場所から始まります。例: `http://localhost:8080/?scene=P2A_Roof`。
名前は [06_vr180.md](06_vr180.md) の一覧にあります。

## 5. VR180 の画像の置き場所

画像は Git に含めず、Cloudflare Pages（`https://ft-lab-doujyunkai.pages.dev/vr180/`）から配信しています。

| 見ている所 | 読み込む画像 |
|---|---|
| この PC・LAN で、`resources/vr180/` に画像があるとき | `resources/vr180/` の画像（公開前の確認用） |
| この PC・LAN で、`resources/vr180/` に画像がないとき | Cloudflare の画像 |
| Web で公開したページ | Cloudflare の画像 |

アドレスに `?images=cloud` か `?images=local` を付けると、どちらを読み込むかを指定できます。例: `http://localhost:8080/?images=cloud`。
いつも使うほうを決めたいときは、`src/images.js` の `IMAGE_SOURCE` を変えます。

## 6. Web で公開するとき

three.js のコピー（`vendor/`）は Git に含めていません。GitHub Pages などで公開するときは、`index.html` の importmap を CDN に変えます。

```json
"three": "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js",
"three/addons/": "https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/"
```

HTTPS で配信されるので、証明書を作らなくても Quest 3 で開けます。

## 7. 困ったとき

| 症状 | 確かめること |
|---|---|
| Quest 3 でページが開かない | PC と同じネットワークか、ファイアウォールで Node.js を許可したか |
| 「ENTER VR」が出ない | `https://` で開いているか（`http://` では PC の localhost だけ動きます） |
| 画面が真っ黒 | `npm run setup` を実行して `vendor/three` ができているか |
| IP が変わって警告が増えた | `npm run cert` を実行し直して、`npm start` をやり直す |
| 前の画像のまま変わらない | ページを読み込み直す |
| ページは出るが景色が出ない | インターネットにつながっているか。`?images=local` のときは `resources/vr180/` に画像があるか |
