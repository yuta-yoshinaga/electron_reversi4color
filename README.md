# electron_reversi4color
リバーシアルゴリズムをJavaScriptで実装

## Description
リバーシのアルゴリズムをJavaScriptで実装したプロジェクトです。
4色の石で、CPU 3人との対戦か、4人での対戦ができます。待った、対局の再開、棋譜、戦績にも対応しています。

## Usage
### Windows
最新リリースから `Reversi4Color-Setup-x.y.z.exe` をダウンロードして実行してください。管理者権限は不要です。署名がないため「Windows によって PC が保護されました」と表示されたら、「詳細情報」から「実行」を選んでください。アンインストールは Windows の設定の「アプリ」から行えます。対局の記録はアンインストール後も `%APPDATA%\Reversi4Color` に残ります。
以前の MSI 形式のインストーラーで入れた場合は、先に Windows の設定からアンインストールしてください。

[最新リリース](https://github.com/yuta-yoshinaga/electron_reversi4color/releases/latest)

### Install
```sh
git clone https://github.com/yuta-yoshinaga/electron_reversi4color.git
cd electron_reversi4color
```

### Run (Electron)
```sh
npm ci
npx install-electron
npm start
```

### Deploy
[DEMO](https://yuta-yoshinaga.github.io/electron_reversi4color/)

## Future Releases
TensorFlowを使って、AIの更新がしたい。

## Contribution
1. Fork it  
2. Create your feature branch  
3. Commit your changes  
4. Push to the branch  
5. Create new Pull Request

## License
[MIT](LICENSE)