# タスク

- [x] OpenSpec 変更記録 `simplify-oauth-login-ui` を作成する
- [x] `src/App.tsx` に `/api/auth/config` のプローブ完了状態・タイムアウト・オフライン抑止を追加する
- [x] `src/components/AuthPanel.tsx` を段階的開示ベースの構成へ再設計する
- [x] `src/styles/workbench.css` に非対称 2 カラム・折りたたみ・フォーカス・タップ領域のスタイルを定義する
- [x] `docs/manual-check.md` と `README.md` のボタン文言を「GitHub でログイン」へ統一する
- [x] `tests/app.test.tsx` に 4 シナリオの自動テストを追加し、`breaks.json` を作成して `npm run verify` と `npm run break` を通す
- [x] 隔離ヘッドレス Chrome で複数環境（OAuth 折りたたみ/展開・Light+・静的 PAT）・複数画面幅（`1280×854`・`854×1280`・`393×851`）を撮影・確認する
- [x] 独立レビュー（コード・仕様・初見 UX）を実施し、指摘を修正する
- [x] 変更記録をアーカイブし、コミットして `origin/main` へ push する
