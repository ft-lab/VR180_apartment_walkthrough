# 開発の手引き

## 1. ファイルの構成

```
index.html              ページ（three.js の importmap）
src/main.js             操作・移動・履歴（戻る）
src/panorama.js         VR180 の表示（左右の目ごとの半球）
src/images.js           VR180 の画像の置き場所（この PC か Cloudflare か）
src/hotspot.js          指さしアイコン
src/spinner.js          読み込み中のアイコン
src/mapboard.js         左手の図（3 枚の図と切り替え、赤丸、現在地）
src/fonts.js            同梱のフォントの読み込み
resources/scenes.json   地点の一覧
resources/vr180/        VR180 の画像（Git には含めない）
resources/drawing/      図（SVG）
fonts/                  日本語フォント（使う文字だけ）と、そのライセンス
scripts/server.mjs      手元で確かめるための配信サーバー
scripts/deploy-images.mjs  VR180 の画像の公開
cloudflare/             画像と一緒に置くファイル（検索に出さない設定、404 のページ）
scripts/                ほかに、three.js のコピー、証明書とフォントの作成
docs/                   ドキュメントと、その画像
LICENSE                 プログラムのライセンス（MIT）
LICENSE-CONTENT.md      画像・図・文章の利用条件（再利用の許可なし）
```

## 2. 地点を足す

1. 画像を `resources/vr180/VR_Doujyunkai_<名前>_180_LR.jpg` に置きます。
2. `resources/scenes.json` の `scenes` に足します。
3. 地点の名前に新しい文字を使ったら、`npm run font` でフォントを作り直します。
4. [06_vr180.md](06_vr180.md) の一覧に足します。
5. `npm run start:http` で、アイコンの位置と図の赤丸を確かめます。
6. 仕上がりを確かめたら、画像を公開します（「3. VR180 の画像を公開する」）。

```json
"P2A_Roof": {
  "title": "翼の屋上",
  "image": "resources/vr180/VR_Doujyunkai_P2A_Roof_180_LR.jpg",
  "position": [-64.03, 4.401, 17.91],
  "yaw": 90.0,
  "floor": "2F",
  "links": []
}
```

| 項目 | 内容 |
|---|---|
| `position` | 目の位置（m）。x は図の右、y は上、z は図の下 |
| `yaw` | 画像の正面の向き（度）。0 で図の上、90 で図の左、-90 で図の右 |
| `floor` | 開く図。`site`（野外）・`1F`・`2F` |
| `maps` | 赤丸を出す図を増やすとき。例 `["site", "1F"]` |
| `links` | 行ける地点。名前だけか、`{"to": 名前, "dir": [左への角度, 上への角度], "dist": 距離}` |

`links` に入れるのは、画像に見えていて、歩いて行ける地点だけにしています。戻る道は B ボタンで足ります。

## 3. VR180 の画像を公開する

画像は Cloudflare Pages に置いています。Git に入れないのは、差し替えるたびに古い画像が履歴に残り、容量が増え続けるためです。

```shell
npm install                 # 公開に使う Wrangler も入る（約 230 MB）
npx wrangler login --use-keyring --scopes account:read user:read pages:write
npm run images              # 公開中の画像と比べる（何も変えない）
npm run images -- --yes     # 公開する
```

- 公開するのは、`resources/scenes.json` に書いてある画像の全部です。変わっていない画像は、もう一度は送られません。
- 公開のあと、画像をダウンロードして中身が同じかを確かめ、それから **Cloudflare に残っている古い版をすべて消します**。
  古い版を消すと、その版の URL も開けなくなります。
- 1 つのファイルは 25 MB まで、全部で 2 万ファイルまでです。
- 公開先の名前は `src/images.js` の `CLOUD_PROJECT` です。
- **画像は Git に残らないので、別の場所に控えを取っておきます。**

## 4. 図

- SVG の座標は 3D モデルと同じ cm です。`position` を 100 倍すると図の上の位置になります。
- 文字は、フォントの無い端末でも読めるように、輪郭の図形にしています。

## 5. フォント

地点の名前と画面の文字だけを Noto Sans JP から抜き出して使っています。英語の設定の Quest 3 でも文字が欠けないようにするためです。

```shell
pip install fonttools
npm run font            # python scripts/make_font.py [NotoSansJP の可変フォントのパス]
```

フォントは SIL Open Font License 1.1 です（`fonts/OFL.txt`）。

## 6. Git に含めないもの

`.gitignore` に入れています。

- `resources/vr180/`（VR180 の画像。Cloudflare Pages から配信）
- `certs/`（秘密鍵を含む証明書）
- `.wrangler/`・`.env`（Cloudflare の作業用のファイルと、認証情報が入りうるもの）
- `vendor/`・`node_modules/`（three.js。`npm install` と `npm run setup` で作られます）
- `AGENTS.md`・`CLAUDE.md`（作業用の内部メモ）
