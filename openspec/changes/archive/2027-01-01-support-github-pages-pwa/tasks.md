# Tasks

## 1. スパイクと仕様確認

- [x] 1.1 `spike/` で Vite サブパスビルドとローカル `/pr-reviewer/` 配信・ヘッドレス Chrome 検証を行う

## 2. 実装

- [x] 2.1 `vite.config.ts`、`index.html`、`public/manifest.webmanifest`、`public/sw.js`、`src/main.tsx` をサブパス相対解決に対応する
- [x] 2.2 `src/lib/pwaPaths.ts` を追加し、`src/App.tsx` で静的ホスト時の OAuth プローブを抑止する
- [x] 2.3 `src/components/AuthPanel.tsx` に GitHub PAT 作成ページへの直接リンクを追加する
- [x] 2.4 `.github/workflows/deploy-pages.yml`・`.github/workflows/ci.yml` と `README.md` を整備する

## 3. 検証・レビュー・完了

- [x] 3.1 `tests/pwaSubpath.test.ts` を追加し、`BASE_PATH=/pr-reviewer/` 実ビルドをヘッドレス Chrome で 404 ゼロ・SW 登録・テーマ切替まで確認する
- [x] 3.2 独立レビューを受け、`breaks.json` を作って `npm run break` と `npm run verify` を通し、アーカイブしてコミットする
