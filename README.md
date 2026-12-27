# VR180 Apartment Walkthrough — 同潤会代官山アパートメント

同潤会代官山アパートメント（1927 年に入居開始、1996 年に解体）をベースに 3D モデルを作り、そこから VR180 の画像を撮影して、
WebXR でクリックして疑似的に歩いて回るような体験をできるようにしたプロジェクトです。  
Meta Quest 3 のブラウザで動きます。PC のブラウザでも見ることができます。

**プレビュー: <https://ft-lab.github.io/VR180_apartment_walkthrough/>**

Quest 3 のブラウザでこのアドレスを開き、「ENTER VR」を押すと VR で見ることができます。

| | | |
|---|---|---|
| ![あおぎり通り](docs/images/aogiri.jpg) | ![15 号館](docs/images/b15.jpg) | ![食堂前の三角広場](docs/images/shokudou.jpg) |
| ![23 号館の売店](docs/images/baiten.jpg) | ![児童遊園](docs/images/yuen.jpg) | ![勝手口の外](docs/images/katteguchi.jpg) |
| ![食事室](docs/images/room6.jpg) | ![台所](docs/images/kitchen.jpg) | ![翼の屋上](docs/images/roof.jpg) |

- 時代は **昭和 35 年（1960 年）ごろの夏の昼** に設定しています。
- 団地の通りと、15 号館の 1 階・2 階の住戸 1 戸ずつを、42 か所の VR180 でつないでいます。食堂と店は、外からガラス越しに中が見えます。
- 文献・図面・写真で確かめられる所はそれに合わせ、史料が見つからない所は当時の一般的な形で補っています。
  **どこが史料のとおりで、どこが推定かは [docs/03_research.md](docs/03_research.md) に書いています。**
  実際の建物をそのまま写したものではありません。たとえば、はじめの場所にある団地の入口の門柱と銘板は、記録が見つからず、想像で作ったものです。

## LLM によるモデリングの実験

このプロジェクトは、**LLM（Claude Opus）に調査からモデリングまでの一連の作業を任せて、どこまで作れるかを試す実験**でもあります。
作者（ft-lab）自身は、モデリングを一切していません。

| 担当 | したこと |
|---|---|
| Claude Opus | 史料の調査、寸法の読み取り、建物・家具・テクスチャの作成、アセットの配置、VR180 の撮影と仕上げ、Web アプリとドキュメントの作成 |
| 作者（ft-lab） | 題材と時代の設定、撮影する地点の指定、仕上がりの確認と修正の指示、Quest 3 での確認 |

形とテクスチャは、Claude が書いたプログラムで作っています。木や草の一部と空の画像は、既存のアセットです。
調べた内容にも LLM の読み違いが含まれている可能性があります。

## はじめかた

Node.js（18 以降）と、OpenSSL（Git for Windows に付属）を使います。

```shell
npm run cert         # LAN 用の自己署名証明書を作る
npm start            # https://<この PC の IP>:8443/ で配信
```

表示されたアドレスを Quest 3 のブラウザで開き、「ENTER VR」を押します。
PC だけで見るときは `npm run start:http` を実行して、`http://localhost:8080/` を開きます。

VR180 の画像はこのリポジトリに入れていません。公開しているもの（Cloudflare Pages の `ft-lab-doujyunkai.pages.dev`）を自動で読み込みます。
表示に使う three.js も CDN から読み込むので、インターネットへの接続が必要です。

くわしい使い方は [docs/01_usage.md](docs/01_usage.md) を見てください。

## ドキュメント

| ファイル | 内容 |
|---|---|
| [docs/01_usage.md](docs/01_usage.md) | 準備、Quest 3 と PC での操作、困ったとき |
| [docs/02_doujunkai.md](docs/02_doujunkai.md) | 同潤会代官山アパートメントとは |
| [docs/03_research.md](docs/03_research.md) | 時代考証。調べた項目ごとに、史料のとおりの所と推定の所 |
| [docs/04_differences.md](docs/04_differences.md) | 調べて省いたもの、当時と違う所、分かっていないこと |
| [docs/05_references.md](docs/05_references.md) | 参考文献・史料 |
| [docs/06_vr180.md](docs/06_vr180.md) | VR180 の作り方と、撮影地点の一覧 |
| [docs/07_development.md](docs/07_development.md) | ファイルの構成、地点の足し方 |
| [CHANGELOG.md](CHANGELOG.md) | 変更履歴 |

## 開発環境

3D モデルの制作と VR180 の撮影に使ったものです。

- [kit-app-template](https://github.com/NVIDIA-Omniverse/kit-app-template)（NVIDIA Omniverse Kit の UI 環境）
  - 木や草などは、Kit から使えるアセットを配置しています
- LLM から Omniverse に接続するエクステンション（セキュリティの観点から非公開）
- Claude Opus 5.5 / 5.6（Anthropic）

## クレジット

- 企画・制作: ft-lab
- 調査・モデリング・VR180 画像・図・プログラム: Claude Opus（ft-lab の指示で作成）
- 空の画像: [Kloofendal 48d Partly Cloudy (Pure Sky)](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky)（Poly Haven、CC0）
- 木と生け垣など植物の一部: NVIDIA Omniverse の Vegetation アセット。公開しているのはレンダリングした VR180 画像だけで、アセットのファイルは含みません
- 食事室（P2A の 6 畳）: 江戸東京博物館の「同潤会代官山アパートメント」の再現展示を一部参考にしました。展示を写したものではなく、展示の写真も含みません
- 表示: [three.js](https://threejs.org/)（MIT License）
- 日本語フォント: Noto Sans JP（SIL Open Font License 1.1、[fonts/OFL.txt](fonts/OFL.txt)）
- 参考にした文献・史料: [docs/05_references.md](docs/05_references.md)

## ライセンス

| 対象 | ライセンス |
|---|---|
| プログラム（`src/`・`scripts/`・`index.html` など） | [MIT License](LICENSE) |
| VR180 画像・配置図と間取り図・ドキュメント | 再利用の許可はしていません（[利用条件](LICENSE-CONTENT.md)） |
| 日本語フォント（`fonts/`） | [SIL Open Font License 1.1](fonts/OFL.txt) |

建物の設計・団地の配置・間取りは、論文や図面などの史料を参照したものです。その内容について権利を主張するものではありません。
