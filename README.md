<p align="center">
  <img src="public/icon-192.png" width="88" alt="RVCode のアイコン">
</p>

<h1 align="center">RVCode</h1>

<p align="center">外出先でも、VS Code に近い操作感で GitHub の Pull Request をレビューする。</p>

<p align="center">
  <strong><a href="https://rv-code.vercel.app/">RVCode を開く →</a></strong>
</p>

RVCode は、AI が作成したコードのレビューに特化した Web アプリです。Android タブレットを中心に、スマートフォンや PC でも使いやすい画面を提供します。

## すぐ使う

1. [RVCode](https://rv-code.vercel.app/) をブラウザで開く。
2. **GitHub でログイン** を選び、GitHub へのアクセスを許可する。
3. PR 一覧からレビューする PR を選ぶ。GitHub の PR URL を直接貼り付けて開くこともできる。

**ログインせずに試したい方**は「デモ PR で試す」からサンプルのレビューを体験できます。

![RVCode のデモ: ファイルツリーと左右分割のコード差分](docs/images/review-workbench.png)

## できること

- シンタックスハイライト付きでファイル全体を表示し、左右分割・統合差分を切り替えてコードを読む。変更箇所はスクロールバー横のマーカーでも確認できる。
- ファイル・フォルダ単位で確認済みにし、拡張子や未確認のファイルで絞り込む。
- 気になった行にコメントを下書きし、GitHub へレビューを送信する。
- テスト削除、型チェックの回避、依存関係の変更など、注意深く読みたい箇所を見つける。
- Dark+ を含む76種類の VS Code 系テーマを切り替え、好みのカスタムテーマも取り込む。
- PR の説明文・コメントを Markdown として読む。

外付けキーボードでは、`j` / `k` で変更箇所の移動、`v` で確認済みにして次へ、`s` で差分表示切替、`t` でテーマ選択、`Ctrl+B`（Mac は `Cmd+B`）でサイドバーの開閉、`Esc` で閉じる操作もできます。

## ホーム画面から起動する

RVCode は PWA（Progressive Web App）です。アプリストアからダウンロードする必要はなく、ブラウザからそのまま使用できます。

### Android・Android タブレット

1. Chrome で [RVCode](https://rv-code.vercel.app/) を開く。
2. メニュー（⋮）から「ホーム画面に追加」または「アプリをインストール」を選ぶ。
3. ホーム画面の RVCode アイコンから起動する。

### iPad・iPhone

1. Safari で [RVCode](https://rv-code.vercel.app/) を開く。
2. 共有メニューから「ホーム画面に追加」を選ぶ。
3. 「Webアプリとして開く」が表示される場合はオンにし、「追加」をタップする。

[Apple のホーム画面追加手順（iPad）](https://support.apple.com/ja-jp/guide/ipad/ipad8f1f7a29/ipados)

iPad・iPhone でも利用できるWebアプリ形式ですが、iOS・iPadOS 実機でのレビュー操作や認証は未検証です。インストール後はホーム画面から起動してログインしてください。

## よくある質問

**GitHub ログインがうまくいかない**

ログイン画面の「その他のログイン方法」から、利用可能な場合はデバイスコードや Personal Access Token（PAT）でログインできます。

**会社や Organization の PR が表示されない**

設定の「Organization アクセスを管理」から GitHub 側の許可を確認し、PR 一覧を更新してください。Organization の設定によっては管理者の承認が必要です。

**コードが外部のAIサービスに送られる？**

差分のリスク検出は端末のブラウザ内で行います。PR の取得とレビュー送信には GitHub API を使用します。

**オフラインで使える？**

ログイン状態が残っている場合、端末に保存済みの PR は PR URL を直接指定して開けます。新しい PR の取得、未取得のファイルの読み込み、GitHub へのレビュー送信にはインターネット接続が必要です。

## 用語

| 用語 | 意味 |
| --- | --- |
| Viewed 進捗 | PR のファイルを確認済みにした割合。PR の更新に応じて管理される。 |
| リスクフラグ | 差分から自動検出した注意項目。 |
| ノイズファイル | ロックファイルや生成物など、レビュー対象から絞り込めるファイル。 |
| ワークベンチ配色 | エディタとサイドバーなど、レビュー画面全体の配色。 |
| 通勤ナビバー | 差分の移動や確認済み操作を行う画面下部の操作バー。 |

## 開発・セルフホスティング

ローカル起動、GitHub OAuth の設定、Vercel・GitHub Pages への独自公開は [開発者向けガイド](docs/development.md) を参照してください。

## ライセンス

[MIT License](LICENSE)

同梱の VS Code 標準テーマは [microsoft/vscode](https://github.com/microsoft/vscode)（MIT License）に由来します。
