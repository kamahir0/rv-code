# UX 問題 18 件の解消とモダンな触り心地アップグレード

## お願いの原文

> ui/uxが良いか、あるいは問題があるか、などをセルフレビューして
>
> もっとわかりやすく、出てるのに押しても何も起きないボタンとか、バグっぽく見える挙動が無いか洗い出して欲しい
>
> uiデザインは大きな問題こそ無く、期待したハードルは超えているとは思うが、モダンなアプリとしては触り心地のリッチさとかが足りない気もした
>
> 1

## 解釈

- 本番サイト `https://rv-code.vercel.app` のセルフレビューで洗い出した全 18 件（表示崩れ・タッチ領域不足・スマホヘッダー占有・状態に応じた無反応ボタン・リポジトリタブ偽装・PR 切替ローディング欠落・空レビュー送信・コメント入力消失・言語混在・ドロワー重なり等）を解消する。
- あわせて `emil-design-eng` 原則に基づき、高頻度・キーボード操作の 0ms レスポンスを保ちつつ、ドロワーのスライド＆左スワイプ閉じ・タップ起動モーダル/トーストの滑らかな出現・回転シェブロン・ジャンプ先ハイライト・Viewed ポップ・上部シマー進捗バー・質感シャドウを導入してモダンな触り心地へ引き上げる。

## 判断

- **`wordWrapCustomized` を導入し、ユーザー未指定時はスマホ画面と Split 差分で自動 Word Wrap ON にする**:
  - 理由: Split 差分の行ごとの灰色スクロールバーとスマホ Unified での見切れを根本から防ぐため。手動で Wrap OFF にしたときも `scrollbar-width: none` で行間ノイズを出さない。
- **`.dc-diff-scroll` に `container-type: inline-size`、`.dc-inline-thread` に `position: sticky; left: 12px` を適用する**:
  - 理由: 長いコード行に合わせてテーブル幅が広がっても、インラインコメントカードや入力欄を常に画面幅内に収めるため。
- **状態に応じた UI 出し分けを徹底する**:
  - 未ログイン時は使えないナビ（Activity Bar / ボトムナビ / サイドバー開閉）を非表示にする。
  - Overview タブ表示中は `Split / Unified` を非表示にする。
  - `selectedRepo` 選択時は `リポジトリ` タブを維持し、`← リポジトリ一覧` パンくずバーを表示する。
  - `APPROVE` 以外の空レビュー送信を UI で事前に防ぐ。
- **アニメーションは `transform` / `opacity` のみとし、キーボード操作は 0ms を厳守する**:
  - 理由: Xiaomi Pad 7 等の高リフレッシュレート画面でも滑らかに保ち、ショートカット操作の体感速度を落とさないため。

## 仮決め

- 【見える】ユーザーが手動で折り返しを切り替える前の既定値は、スマホ画面および Split 差分では自動 ON（行間スクロールバー防止・見切れ防止）、タブレット縦 Unified では OFF とする。変え方: `src/App.tsx` を編集する。
- 【見える】モバイル下部ナビやステータスバー等のラベルを日本語基調（VS Code 固有の `Split` / `Unified` / `Wrap` は英語維持）へ統一する。変え方: `src/components/ActivityBar.tsx`, `src/components/StatusBar.tsx`, `src/components/DiffViewer.tsx`, `src/components/TitleBar.tsx`, `src/components/CommuteNavBar.tsx` を編集する。
- 【見える】全ファイル確認済みかつ末尾ファイルにいるとき、右下ボタンは「レビュー送信へ」に切り替わりレビュー送信モーダルを開く。変え方: `src/components/CommuteNavBar.tsx`, `src/App.tsx` を編集する。

## 壊してはいけないこと

- 既存の Shiki ハイライト・76 テーマ・Viewed の SHA スコープ・OAuth/PAT ログイン・Organization 管理リンク・キーボードショートカット（`t`, `s`, `j`, `k`, `v`, `Ctrl+B`, `Esc`）を壊さないこと。
- キーボードショートカット起動のモーダルにはアニメーション遅延を入れないこと。
- `APPROVE` 以外の空レビュー送信を UI で事前に防ぐこと。

## 先に確かめること

なし

## 別の AI のレビュー

独立レビュー（`research` サブエージェント）の指摘と対応:

1. **[High] ドロワーの左スワイプ閉じがスライダー操作や斜め縦スクロールを奪う**（`src/App.tsx`）→ `input, textarea, select, [role="slider"]` 上の pointerdown を除外し、10px 移動時点で `x` / `y` 軸をロック、閉じ判定も `axis === 'x' && dx < 0 && Math.abs(dx) > Math.abs(dy)` と直近移動速度で判定するよう修正。
2. **[Medium] タブバー切替・タブ閉じる時に `currentHunkIndex` がリセットされず `3/2` のような不正表示になる**（`src/App.tsx`）→ `activeEditorTab` / PR 変更時の `useEffect` で `-1` にリセット。
3. **[Medium] リポジトリ選択やキュー切替で検索フィルタが残留する**（`src/components/PrListSidebar.tsx`）→ `queue` または `selectedRepo` 変更時に `filter` をクリア。
4. **[Medium] `Overview` タブ往復でインラインコメント入力が消える・SHA 未考慮**（`src/App.tsx`, `src/components/DiffViewer.tsx`）→ `inlineDraftTexts` を `App.tsx` へ引き上げ、`viewedScopeKey`（`owner/repo#number@headSha`）を含めたキーで保持しログアウト時にクリア。
5. **[Medium] `SettingsSidebar` の閉じるボタンが 28×28px のまま & 空状態の `"PRs"` 旧表記**（`src/components/SettingsSidebar.tsx`, `src/App.tsx`）→ `dc-sidebar-icon-btn` 適用、`"PR"` 表記と `確認して次へ` ラベルを統一。
6. **[Low] Split 手動 Wrap OFF 時のデスクトップ視認性・旧 `wordWrap: true` 設定互換・`ReviewSubmitModal` の PR 切替リセット・`.is-inactive-context` の透明度** → `:hover` 時の細いスクロールバー表示（fine pointer 限定）、`loadPreferences()` での互換判定、`<ReviewSubmitModal key={activePrKey} />`、`opacity: 0.72` をすべて反映。

## 確かめていないこと

- **Xiaomi Pad 7 実機でのスワイプ閉じ・高リフレッシュレート描画・`word-break` / タップ感**: 隔離ヘッドレス Chrome（`1280×854`・`854×1280`・`393×851`）で表示・コメント幅保護・エラー 0 件を確認済みだが、タッチでのドロワースワイプ追従や `@starting-style` の実機体感は M1 / M4 で確認する必要がある。
- **`REQUIREMENTS.md` 変更なし**。

## Capabilities

### Modified Capabilities

- `vscode-diff-viewer`: 折り返し既定・コメント幅保護・Overview 時の切替ボタン非表示・コメント入力保持
- `pr-review-workbench`: 状態に応じた操作制御・リポジトリ絞り込み＆戻り導線・空レビュー送信防止・未ログイン時ナビ非表示
- `android-tablet-pwa`: 移動中ナビの境界無効化・全件確認済み CTA 切替・ドロワースワイプ閉じと触り心地
