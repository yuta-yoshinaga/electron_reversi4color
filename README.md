# electron_reversi4color

[![CI](https://github.com/yuta-yoshinaga/electron_reversi4color/actions/workflows/ci.yml/badge.svg?branch=develop)](https://github.com/yuta-yoshinaga/electron_reversi4color/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/yuta-yoshinaga/electron_reversi4color)](https://github.com/yuta-yoshinaga/electron_reversi4color/releases)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

黒・白・青・赤の 4 色で競うリバーシです。ブラウザか、Electron で作った Windows アプリで遊べます。サーバーは使わず、ルールの判定も CPU の思考も手元で行います。

**[ブラウザで遊ぶ](https://yuta-yoshinaga.github.io/electron_reversi4color/)** ／ **[Windows アプリをダウンロードする](https://github.com/yuta-yoshinaga/electron_reversi4color/releases/latest)**

<img src=".github/images/board.png" alt="対局中の画面" width="480">

## できること

- CPU 3 人との対戦（弱い・普通・やや強い・強い、1〜4 番手を選択）と、1 台での四人対戦
- 6×6、8×8、10×10、12×12、14×14、16×16 の盤
- 置ける場所と、裏返せる石の数の表示（アシストモード）
- 最後に置かれた石の印と、棋譜の表示
- 待った。四人対戦では 1 手、CPU との対戦では自分の番まで戻します
- CPU の強さごとの戦績（待ったを使わず、最後まで打った対局だけを数えます）
- キーボードでの操作。盤の上では矢印キーで動き、Enter で石を置きます
- ゲームの速さと、終了時のアニメーションの切り替え
- 石、マス、枠線の色と、17 種類のテーマの変更

色、テーマ、アシスト、速さ、終了時のアニメーションは、対局を続けたまま変えられます。ほかの設定を変えると、新しい対局が始まります。閉じて開き直しても、続きから遊べます。

## ルール

手番は黒、白、青、赤の順です。置ける場所がない色は手番を飛ばします。全員が置けなくなったら対局終了で、石が最も多い色の勝ちです。

最も多い色が 2 色以上なら引き分けです。ただし CPU との対戦で、自分がその中にいなければ負けです。

## Windows アプリ

[最新リリース](https://github.com/yuta-yoshinaga/electron_reversi4color/releases/latest)から `Reversi4Color-Setup-x.y.z.exe` をダウンロードして実行します。64 ビット版の Windows 10 以降が必要です。管理者権限は要りません。

署名がないため「Windows によって PC が保護されました」と表示されることがあります。その場合は「詳細情報」から「実行」を選んでください。

アンインストールは、Windows の設定の「アプリ」から行えます。以前の MSI 形式のインストーラーで入れた場合は、新しいものを入れる前にそれをアンインストールしてください。

## データの保存と通信

対局、設定、戦績は、ブラウザまたはアプリの中だけに保存し、どこにも送りません。Windows アプリのデータは `%APPDATA%\Reversi4Color` にあり、アンインストールしても残ります。

Web フォントを使うテーマを選んでいる間は、フォントを Google Fonts から読み込みます。

## 動かし方

Node.js が必要です。動作は Node.js 26 で確認しています。

```sh
git clone https://github.com/yuta-yoshinaga/electron_reversi4color.git
cd electron_reversi4color
npm ci
npx install-electron
npm start
```

ブラウザで遊ぶだけなら、`docs/index.html` を直接開いても動きます。

## 仕組み

| 場所 | 役割 |
|---|---|
| `docs/local/engine.js` | リバーシのルール、CPU、待った、対局の保存 |
| `docs/main.js` | Electron のウィンドウ |
| `docs/` のほかのファイル | 画面（HTML、CSS、jQuery）。[reversigo](https://github.com/yuta-yoshinaga/reversigo) と共通で、直すときは reversigo 側を直します |
| `installer/` | Windows のインストーラー |
| `test/`、`e2e/` | テスト。`e2e/` は本物のブラウザと Electron で対局します |

「やや強い」と「強い」の CPU は、乱数で最後まで打つ試し打ちを繰り返し、勝率の高い手を選びます。

## 開発

| コマンド | 内容 |
|---|---|
| `npm test` | テスト |
| `npm run lint` | 静的解析 |
| `npm run coverage` | テストの網羅率の確認 |
| `scripts/shared-page.sh check` | 画面が reversigo の版と一致するかの確認（ネットワークが必要） |

ほかのコマンドと開発の決まりは [CLAUDE.md](CLAUDE.md) にあります。変更は `develop` 向けの Pull Request で送ってください。

`master` にマージすると、[公開サイト](https://yuta-yoshinaga.github.io/electron_reversi4color/)に反映され、インストーラー付きの [Release](https://github.com/yuta-yoshinaga/electron_reversi4color/releases) も作られます。

## ほかの版

4 色: [Java](https://github.com/yuta-yoshinaga/reversi4colorjava) ／ [PHP](https://github.com/yuta-yoshinaga/reversi4colorphp)

2 色: [Electron](https://github.com/yuta-yoshinaga/electron_reversi) ／ [Go](https://github.com/yuta-yoshinaga/reversigo) ／ [Rust](https://github.com/yuta-yoshinaga/reversirust) ／ [Zig](https://github.com/yuta-yoshinaga/reversizig) ／ [Ruby](https://github.com/yuta-yoshinaga/reversiruby) ／ [PHP](https://github.com/yuta-yoshinaga/reversiphp) ／ [Python](https://github.com/yuta-yoshinaga/ReversiPython) ／ [Java](https://github.com/yuta-yoshinaga/reversijava) ／ [Spring Boot](https://github.com/yuta-yoshinaga/reversispring) ／ [Node.js](https://github.com/yuta-yoshinaga/reversinodejs) ／ [ASP.NET Core](https://github.com/yuta-yoshinaga/ReversiAspDotNetCore)

## ライセンス

[MIT](LICENSE)
