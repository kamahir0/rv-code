# DiffCode — PR レビュー専用アプリ

AI に作らせたコードの Pull Request を、外出先・移動中の **Xiaomi Pad 7（Android タブレット）** や一般の Android 端末でも、PC の VS Code に近い見やすさ・読みやすさでレビューするための PWA アプリです。

本プロジェクトは [お願い駆動開発（onegai-driven-development）](https://github.com/kamahir0/onegai-driven-development) で開発しています。

## 用語表（Glossary）

| 用語 | 意味 |
| --- | --- |
| DiffCode | 本 PR レビュー専用アプリの名前 |
| Viewed 進捗 | PR の `headSha` 単位で管理されるファイル確認済み状態 |
| リスクフラグ | 外部 LLM を使わず差分から決定的に検出する注意項目（テスト削除、`as any` / `@ts-ignore`、大規模差分、依存変更など） |
| ノイズファイル | `package-lock.json` や `dist/*.min.js` などレビュー優先度の低い生成物・ロックファイル |
| ワークベンチ配色 | エディタ背景だけでなく Activity Bar / Sidebar / Status Bar まで含めた VS Code 画面全体の配色 |
| 通勤ナビバー | 画面右下に表示する `Prev/Next Hunk`・`Prev File`・`Viewed & Next` のワンタップ操作バー |

## 主な機能

- **VS Code 互換の差分ワークベンチ**: Activity Bar、開閉式サイドバー、エディタタブ、Side-by-Side / Unified 切替、行内ワード差分、折り返し（Wrap）、空白無視、コンテキスト展開、Status Bar
- **Shiki v4 シンタックスハイライト**: TextMate 文法で旧側・新側の連続テキストをトークン化し、複数行コメントや文字列の色付け状態を維持
- **VS Code テーマ網羅（76 種 + カスタム JSONC 取込）**:
  - 公式 VS Code 標準 **17 テーマ**（`Dark+`、`Dark Modern`、`Light+`、`Light Modern`、`Dark High Contrast`、`Light High Contrast`、`Abyss`、`Kimbie Dark`、`Monokai`、`Monokai Dimmed`、`Quiet Light`、`Red`、`Solarized Dark`、`Solarized Light`、`Tomorrow Night Blue` など）
  - Shiki 同梱 **59 テーマ**（`Tokyo Night`、`One Dark Pro`、`GitHub Dark/Light`、`Dracula`、`Nord`、`Catppuccin`、`Kanagawa` など）
  - 任意の VS Code テーマ JSON / JSONC の貼り付け・ファイル取込
- **AI 作成コード向けレビュー支援**: 生成物/ロックファイルのワンタップ非表示、テスト削除・型/Lint 回避・TODO・依存変更の自動検出、PR 概要での要約リスト
- **GitHub ログイン & デモモード**:
  - GitHub OAuth Web Flow（Node サーバー併設時、CSRF `state` 検証付き）
  - GitHub OAuth Device Flow（Node サーバーの CORS プロキシ経由）
  - Personal Access Token（PAT）ログイン（ブラウザから GitHub API へ直接接続）
  - ログインなしで即試せる **デモモード**（TypeScript / Python / Rust のサンプル AI 作成 PR 3 本）
- **Xiaomi Pad 7 / Android 対応 PWA**: 画面幅に応じた最適レイアウト（横向きタブレット: Side-by-Side、縦向きタブレット: ドロワー + Unified、スマホ: ボトムナビ + Unified）、オフラインキャッシュ、キーボードショートカット（`j` / `k` / `v` / `s` / `t` / `Ctrl+B` / `Esc`）

## クイックスタート

### 開発サーバー

```bash
npm install
npm run dev
```

### 本番ビルド & 起動（OAuth / Device Flow プロキシ対応）

```bash
npm run build
PORT=8787 npm start
```

ブラウザで `http://localhost:8787` を開きます。

### GitHub OAuth の設定（任意）

環境変数を設定して起動すると、Welcome 画面に OAuth / Device Flow ボタンが表示されます。

```bash
# Web Flow + Device Flow の両方を有効化
export GITHUB_CLIENT_ID="your_oauth_app_client_id"
export GITHUB_CLIENT_SECRET="your_oauth_app_client_secret"
export GITHUB_OAUTH_CALLBACK_URL="http://localhost:8787/api/auth/github/callback"
npm start
```

※ `GITHUB_CLIENT_ID` のみ設定した場合は Device Flow が有効になります。未設定でも PAT ログインとデモモードは利用できます。

## Xiaomi Pad 7 / Android へのインストール（PWA）

### Vercel で公開してパスキー / 2段階認証（GitHub OAuth）を使う（推奨）

1. [Vercel](https://vercel.com/) でこのリポジトリを Import して一度 Deploy し、発行された本番 URL（`https://<your-app>.vercel.app`）を確認します。
2. GitHub の **Settings → Developer settings → OAuth Apps → New OAuth App** でアプリを作成します。
   - **Homepage URL**: `https://<your-app>.vercel.app`
   - **Authorization callback URL**: `https://<your-app>.vercel.app/api/auth/github/callback`
   - **Enable Device Flow** にチェック（`GITHUB_CLIENT_ID` 設定時はデバイスコードログインボタンが表示されるため）
3. Vercel の **Settings → Environment Variables** に以下を設定し、**Redeploy** します（以後は `main` へ push するたびに自動更新）。
   - `GITHUB_CLIENT_ID`（必須）
   - `GITHUB_CLIENT_SECRET`（必須）
   - `SESSION_SECRET`（任意・未設定または空文字時は `GITHUB_CLIENT_SECRET` から暗号化鍵を導出）
4. Xiaomi Pad 7 / Android の Chrome で本番 URL を開き、メニューから **「ホーム画面に追加」** → **「GitHub OAuth でログイン」** をタップすると、GitHub 本体のパスキー / 2 段階認証でログインできます。（※ Vercel の Preview URL では Callback URL 不一致のため OAuth Web Flow は本番 URL のみ対応）

### GitHub Pages で公開して使う（PAT のみ・サーバーレス静的配信）

1. このリポジトリを GitHub の **Public** リポジトリとして push します。
2. GitHub の **Settings → Pages → Source** で **`GitHub Actions`** を選択します。
3. Actions タブで **`Deploy PWA to GitHub Pages`** を実行（初回 push で失敗している場合は Re-run）すると、`https://<user>.github.io/<repo>/` に PWA が公開されます（以後は `main` へ push するたびに自動更新）。
4. Xiaomi Pad 7 / Android の Chrome で公開 URL を開き、メニューから **「ホーム画面に追加」** または **「アプリをインストール」** を選択します。
5. ログイン画面のリンクから GitHub PAT を作成・コピーし、DiffCode の入力欄へ貼り付けてログインします（トークンは端末ブラウザ内のみに保存され、GitHub API へ直接送信されます）。

### ローカル / 独自サーバーで使う

1. 同一 LAN または HTTPS で配信したアプリ URL を Android Chrome で開きます。
2. メニューから **「ホーム画面に追加」** または **「アプリをインストール」** を選択します。
3. スタンドアロンアプリとして起動でき、横向き（3:2）・縦向き（2:3）のどちらも快適に表示されます。

## 開発・検証コマンド

```bash
npm run check      # 要件・仕様・変更記録・テスト対応の検査
npm run verify     # workflow test / typecheck / vitest / build を一括実行
npm run break      # 経緯コメント箇所を壊してテスト検知を確認
npm run themes:sync # microsoft/vscode から標準 11 テーマを再取得
```

## ライセンス

[MIT License](LICENSE)。

`src/themes/builtin/` に同梱している VS Code 標準テーマは [microsoft/vscode](https://github.com/microsoft/vscode)（MIT License）に由来します。
