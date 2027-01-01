# GitHub Pages 向け PWA サブパス配信対応と CI/デプロイ整備

## お願いの原文

> githubはpwaの配布には使えないか
>
> 今回のツールはmitライセンスでいい
>
> 推奨結論で進めて

## 解釈

- MIT ライセンスの公開リポジトリとして **GitHub Pages**（`https://<user>.github.io/<repo>/`）から PWA を無料・サーバー管理ゼロで配布できるようにする。
- ルートパス（`/`）のローカル配信・Node OAuth サーバー運用も壊さずに維持する。
- GitHub Pages では静的ホスティングのみになるため、PAT ログインを主導線としてトークン発行ページへの直接リンクを Welcome 画面に添え、`*.github.io` 上では不要な `/api/auth/config` プローブを抑止してコンソール 404 ノイズを無くす。
- GitHub Actions で `main` push ごとの自動検証・Pages デプロイと、Pull Request ごとの ODD コミット検査（`npm run check -- --commits`）を自動化する。
- リポジトリ作成・push・GitHub Pages 有効化は外部公開にあたるため、人間の了承を得るまで実行しない。

## 判断

- **`vite.config.ts` に `base: process.env.BASE_PATH || './'` を設定し、`manifest.webmanifest` / `index.html` / `sw.js` / `src/main.tsx` をすべて配置先相対パスで解決する**（不採用: リポジトリ名 `/pr-reviewer/` のハードコード）:
  - 理由: ローカル `/`、GitHub Pages `/pr-reviewer/`、リポジトリ名変更後の任意サブパスのすべてで同じコードベースが動作するため。
- **GitHub Actions 公式 `deploy-pages@v4` を採用**（不採用: `gh-pages` ブランチ運用）:
  - 理由: ビルド成果物用の余分なブランチを汚さずに済み、デプロイ前に `npm run verify` を必須ゲートにできるため。
- **`*.github.io` では `/api/auth/config` へのプローブをスキップする**:
  - 理由: GitHub Pages には Node OAuth プロキシが存在しないため、初回ロードのたびに 404 コンソールエラーが出るのを防ぐため。

## 仮決め

- 【見える】GitHub Pages 運用時は PAT ログインを主導線とし、Welcome 画面に GitHub トークン発行画面への直接リンク（Classic / Fine-grained）を追加する。変え方: `src/components/AuthPanel.tsx` を編集する。
- 【見える】GitHub Actions（`.github/workflows/deploy-pages.yml`）で `main` ブランチへの push ごとに自動ビルド・検証・GitHub Pages デプロイを行い、Pull Request 時には `.github/workflows/ci.yml` で ODD の `npm run check -- --commits` も自動実行する。変え方: `.github/workflows/` を編集する。

## 壊してはいけないこと

- `public/sw.js` のアセットキャッシュとオフラインフォールバックが `self.location.href` 基準で相対解決され、サブパス（`/<repo>/`）配信時にルート `/index.html` を 404 で取りに行かないこと。
- `BASE_PATH=/pr-reviewer/` 付きでビルドしても Shiki の遅延ロードチャンク（言語・テーマ）と PWA アイコン・マニフェストが 404 にならないこと。

## 先に確かめること

- [x] Vite をサブパス（`BASE_PATH=/pr-reviewer/`）でビルドし、ローカル HTTP サーバーの `/pr-reviewer/` 配下で配信したときに、`index.html`・`manifest.webmanifest`・`sw.js`・アイコン・Shiki 遅延チャンクが 404 ゼロで読み込まれる — 結果: 2027-01-01 に `BASE_PATH=/pr-reviewer/ npm run build`＋分離ヘッドレス Chrome（`verify-subpath-chrome.mjs`）で確認。SW 登録スコープ `/pr-reviewer/`、Dark+ シンタックス色 9 種、Light+ 遅延テーマチャンク切替とも 200 OK（404 ゼロ）。`index.html` の `%BASE_URL%` 展開により manifest/icon も `/pr-reviewer/` 配下へ正しく出力されることを確認。

## 別の AI のレビュー

独立レビュー（`research` サブエージェント）の指摘と対応:

1. **[High] 未使用の `resolveSwShellUrls` ヘルパーをテストしており `public/sw.js` 本体への回帰保証が弱い** → 未使用ヘルパーを削除して `経緯:` コメントを `public/sw.js` へ移し、`tests/pwaSubpath.test.ts` で `node:vm` を使って `public/sw.js` 本体を直接評価・検証するよう修正。
2. **[High] `deploy-pages.yml` が `repository.name` ハードコードのため User/Org Pages やカスタムドメインで破綻** → `actions/configure-pages@v5` の `steps.pages.outputs.base_path` から `BASE_PATH` を正規化して渡すよう修正。
3. **[High] `index.html` の `./manifest.webmanifest` 等が深いパスの `404.html` で壊れる** → `%BASE_URL%manifest.webmanifest` / `%BASE_URL%icon.svg` / `%BASE_URL%icon-192.png` に変更し、`dist/index.html` でも `/pr-reviewer/` 付きへ展開されるよう修正。
4. **[Medium] 「先に確かめること」の記載が検証結果とずれていた** → ヘッドレス Chrome 検証完了結果に更新。
5. **[Medium] `README.md` と `M3` の初回デプロイ手順で、Source 切替前の push 失敗・Re-run の案内と PAT 貼り付け手順が不足** → 手順を修正し、Re-run とトークン貼り付けを明記。
6. **[Low] PAT 作成リンクのタップ領域が小さい（~14px）** → `minHeight: 36`・上下パディングを追加してタッチ操作性を改善。

## 確かめていないこと

- **M3 GitHub Pages 公開 URL からの実機 PWA インストールと PAT ログイン**: リポジトリ作成・push・GitHub Pages 有効化は外部公開のため未実施。公開後に実 URL を Xiaomi Pad 7 Chrome で開いて確認する必要があり、問題があればパスやマニフェスト設定の調整が要る。
- **カスタムドメインでの GitHub Pages 運用**: `shouldProbeAuthServer` は `*.github.io` のみプローブを抑止するため、独自ドメインで静的公開した場合は `/api/auth/config` が 404 ログを出す（動作への影響なし）。

## Capabilities

### Modified Capabilities

- `android-tablet-pwa`: サブパス配信対応（GitHub Pages PWA デプロイ・相対 Service Worker / Manifest・Actions ワークフロー）
