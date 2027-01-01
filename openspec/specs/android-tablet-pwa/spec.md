# android-tablet-pwa Specification

## Purpose

Xiaomi Pad 7（11.2 インチ 3:2）を中心にあらゆる Android タブレット・スマートフォンで快適に使えるレスポンシブ設計、移動中の片手・親指ナビゲーション、キーボードショートカット、PWA インストール・オフライン閲覧を提供する。

## Requirements

### Requirement: 移動中操作とキーボードショートカット

アプリは Prev/Next Hunk・Prev File・Viewed & Next のワンタップ操作と、キーボードショートカット（`s`, `t`, `j`, `k`, `v`, `Escape`）を MUST 提供する。（要件: C2, C3）

#### Scenario: Viewed と次ファイルへ進む操作がワンタップで完結する
- **WHEN** ユーザーが「Viewed & Next」を押す
- **THEN** 現在のファイルが Viewed としてマークされ、次の未確認ファイルまたは次ファイルへ切り替わる
- **検証**: 自動 marks current file viewed and advances to next file

#### Scenario: キーボードショートカットで主要操作を実行できる
- **WHEN** フォーカスが入力欄以外にある状態で `t` や `s` や `Escape` を押す
- **THEN** テーマピッカー開閉・差分モード切替・モーダルクローズが即座に動作する
- **検証**: 自動 supports keyboard shortcuts outside text inputs

### Requirement: Xiaomi Pad 7 と一般 Android デバイスへのレスポンシブ対応と PWA 化

アプリは画面幅に応じてレイアウトを最適化し、Android Chrome からホーム画面に追加可能な PWA マニフェストと Service Worker を MUST 備える。（要件: C2, C4）

#### Scenario: 画面幅ブレークポイントごとに適切なレイアウトモードを判定する
- **WHEN** ビューポート幅が `1280`、`854`、`393` のときレイアウトモードを算出する
- **THEN** 順に `desktop`（Side-by-Side 既定）、`tablet-portrait`（Unified 既定 + ドロワー）、`phone`（Unified 既定 + ボトムナビ）を返す
- **検証**: 自動 selects layout mode for pad landscape portrait and phone

#### Scenario: Xiaomi Pad 7 実機での表示とタッチ操作
- **WHEN** Xiaomi Pad 7 の Chrome でアプリを開き、ホーム画面に追加して縦横回転しながらデモ PR をレビューする
- **THEN** 見切れや重なりがなく、文字サイズ・タップ領域・操作感が快適である
- **検証**: 手動 M1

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

### Requirement: 移動中ナビの境界無効化とドロワースワイプ操作

移動中ナビバーは移動先のないハンクボタンを無効化し、全ファイル確認済み時の主ボタンをレビュー送信へ MUST 切り替える。（要件: C2, C4）

#### Scenario: ハンクが 1 件のファイルでは前後ハンクボタンを無効化し、全件確認済み後はレビュー送信へ切り替わる
- **WHEN** ハンクが 1 件のみのファイルを表示し、すべてのファイルを確認済みにして末尾ファイルにいる
- **THEN** `前のハンクへ` と `次のハンクへ` が無効化され、主ボタンが `レビュー送信へ` に切り替わってレビュー送信モーダルを開く
- **検証**: 自動 disables hunk buttons when only one hunk exists and switches final cta to submit review

### Requirement: RVCodeのアプリアイコン

PWAの通常アイコンとマスカブルアイコン、ブラウザのファビコン、アプリ内のブランドマークにはユーザー提供の吹き出しと追加・削除行の意匠を MUST 使用する。

#### Scenario: マニフェストとオフラインシェルに必要なアイコンを含む
- **WHEN** マニフェストと Service Worker のシェルキャッシュ対象を確認する
- **THEN** 192px・512pxの通常アイコン、512pxのマスカブルアイコン、180pxのApple touch icon、SVGファビコンが適切な相対パスで参照またはキャッシュされ、新しいシェルのインストールでは HTTP キャッシュから再利用せず再取得する
- **検証**: 自動 declares and caches the branded app icons with separate maskable artwork
