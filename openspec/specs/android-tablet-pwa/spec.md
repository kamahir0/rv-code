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
