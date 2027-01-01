# Spec Delta

## ADDED Requirements

### Requirement: サブパス配信および GitHub Pages PWA デプロイ対応

アプリはルート（`/`）とサブパス（`/<repo>/`）の両方で PWA マニフェスト・Service Worker・アイコン・遅延ロードチャンクを正しく解決し、静的ホスト（GitHub Pages）上で不要な OAuth 設定プローブを行わずに動作 MUST する。（要件: C2, C4）

#### Scenario: サブパス配信時に Service Worker のキャッシュ対象 URL を配置先基準で解決する
- **WHEN** `sw.js` の URL が `https://kamahir0.github.io/pr-reviewer/sw.js` または `http://localhost:8787/sw.js` であるときシェルキャッシュ対象を解決する
- **THEN** それぞれ配置先のディレクトリ配下の完全 URL（`/pr-reviewer/index.html` 等、ルート時は `/index.html` 等）を返す
- **検証**: 自動 resolves service worker shell urls relative to subpath scope

#### Scenario: GitHub Pages などの静的ホストでは不要な OAuth 設定プローブをスキップする
- **WHEN** ホスト名が `*.github.io` かどうかを判定する
- **THEN** `kamahir0.github.io` では `false`、`localhost` や独自サーバーでは `true` を返す
- **検証**: 自動 skips oauth server probe on static github pages host

#### Scenario: GitHub Pages 公開 URL から Xiaomi Pad 7 でインストールして PAT ログインする
- **WHEN** GitHub Pages で公開した `https://<user>.github.io/<repo>/` を Xiaomi Pad 7 の Chrome で開き、ホーム画面に追加して PAT ログインする
- **THEN** サブパス上で 404 なく PWA 起動でき、自分の PR を閲覧できる
- **検証**: 手動 M3
