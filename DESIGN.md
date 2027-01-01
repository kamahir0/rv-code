# RVCode — DESIGN.md

## 1. タスク中心 UX 設計

- **想定ユーザー**: AI コーディングエージェント（Claude Code / Codex / Antigravity など）が生成した PR を日常的にレビューする開発者。VS Code のキーボード操作・配色・差分 UI に習熟している。
- **利用シーン**: 通勤中・外出先・カフェなどで **Xiaomi Pad 7（11.2 インチ 3:2、横向き 1067–1504 CSS px / 縦向き 700–1023 CSS px）** を主端末として使用。機種変後も一般 Android タブレット・スマホでそのまま利用。
- **主要タスク**:
  1. PR をすぐ開いて変更説明（Markdown）と差分ファイルを確認する。
  2. PC の VS Code と同じ見慣れた配色（既定 `Dark+` および `Visual Studio 2019 Dark` など 77 種）と Side-by-Side / Unified 差分で素早く精読する。
  3. ファイルごとに `Viewed` を付けて進め、気づいた行にインラインコメントを下書きして一括送信する。
- **情報優先順位**:
  1. Primary: コード差分本体（エディタ領域が常に主役）
  2. Secondary: 変更ファイル一覧（拡張子別ファイルアイコン付き）・Viewed 進捗
  3. Tertiary: PR 概要（Markdown 説明・CI チェック・コミット・会話）・設定・テーマ選択（同じモーダル形式）
- **画面モード（Impeccable）**: **Operate + Read**（装飾を抑え、精読精度・スキャン性・ネイティブな馴染みやすさを優先）

## 2. デザインシステム（VS Code ワークベンチ基準）

- **アプリアイコン**: ユーザー提供の吹き出しと差分行の立体アイコンをホーム画面用に採用。アプリ内ロゴはモノクロシンボルを `currentColor` 追従の SVG として描画し、PR 未選択時・タブ全閉じ時の透かし背景にも使用する。

- **配色ソース**: 固定色ではなく、選択中の VS Code テーマ（77 種 + カスタム JSONC）から生成した `--vsc-*` CSS カスタムプロパティを全 UI に適用。
- **既定 `Dark+` ワークベンチ**:
  - Editor: `#1E1E1E` / Foreground: `#D4D4D4`
  - Sidebar: `#252526` / Activity Bar: `#333333`
  - Title Bar: `#3C3C3C` / Status Bar: `#007ACC`
  - Diff Inserted: `rgba(155, 185, 85, 0.20)` (line) / `rgba(155, 185, 85, 0.40)` (inline word)
  - Diff Removed: `rgba(255, 0, 0, 0.20)` (line) / `rgba(255, 0, 0, 0.40)` (inline word)
- **タイポグラフィ**:
  - UI: `-apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans JP", sans-serif`
  - Code: `"Cascadia Code", "JetBrains Mono", "Fira Code", ui-monospace, SFMono-Regular, Menlo, monospace`
  - `font-variant-numeric: tabular-nums` を行番号・`+add/-del` 統計・進捗カウンタに適用
- **スペーシング / タッチ基準**:
  - 主要ボタン・モバイルナビ・CommuteNavBar は `>= 44px` タップ領域を目安とする。変更ファイルのツリー行は情報密度を優先し、PC 28px / タッチ 32px、フラット行は PC 36px / タッチ 40px を基準とする
  - `env(safe-area-inset-*)` で Android のジェスチャーバー・画面端を回避
- **モーション（`emil-design-eng`）**:
  - `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)`、`--ease-drawer: cubic-bezier(0.32, 0.72, 0, 1)`
  - 押下フィードバック `transform: scale(0.97)`（140ms）
  - ホバーは `@media (hover: hover) and (pointer: fine)` に限定（タッチ端末の残留ホバー防止）
  - キーボード操作の切替は無アニメーション、`prefers-reduced-motion: reduce` 準拠

## 3. レスポンシブ構成・クローム予算（フッター廃止）

固定クロームは **上部 2 段以内・下部 1 段（フッター廃止）** に抑え、コード閲覧領域の縦幅を最大化する。

| ブレークポイント | 対象例 | 固定クローム構成（合計） | サイドバー | 既定差分モード |
| --- | --- | --- | --- | --- |
| `>= 1024px` (`desktop`) | Xiaomi Pad 7 横向き・PC | `TitleBar 36px` + `EditorTabBar 34px` + `CommuteNavBar 38px`（**108px**） | 固定 284px（開閉可） | Side-by-Side |
| `700px–1023px` (`tablet-portrait`) | Xiaomi Pad 7 縦向き | `TitleBar 36px` + `EditorTabBar 34px` + `CommuteNavBar 38px`（**108px**） | スライドドロワー | Unified |
| `< 700px` (`phone`) | Android スマホ | `TitleBar 42px` + `EditorTabBar 36px` + `CommuteNavBar 44px` + `BottomNav 50px`（**172px**） | スライドドロワー | Unified（Wrap 推奨） |

- 差分操作（`Split/Unified`・`全体表示`・`Wrap`・`空白無視`）は `EditorTabBar` 右端へ集約（スマホ幅は `表示` ポップオーバー）。
- ファイルパス・統計は非固定の薄いパンくず行に置き、スクロール時はコードのみが画面を占有する。
- 変更ファイル一覧の検索とフィルタは進捗行の「絞り込み」に集約し、初期状態で閉じる。展開時の操作モデルは排他セグメントタブ（`すべて / 未確認 / テスト`）／`All` 既定の拡張子チェックボックス・ドロップダウン／`生成物隠す` チェックボックスとする。
- デスクトップ表示では左ペイン右端のドラッグハンドルで幅を `200px〜520px` の範囲で調整でき、ダブルクリックで標準幅（`284px`）に戻る。
- 既読ファイルだけを含むフォルダは初期状態で閉じ、手動開閉を優先する。
- 設定とテーマ選択は同じモーダルで開く。テーマ検索は明示的な入力操作で開始する。

## 4. 状態マトリクス

| 状態 | 振る舞い |
| --- | --- |
| **Loading** | レイアウトシフトを抑えたスケルトン行表示 |
| **Empty** | 理由と次の行動 CTA（例: PR がない時のデモ PR / URL 指定導線、フィルタ結果 0 件時の「フィルタ解除」） |
| **Error** | 401/レート制限/オフライン等を平易に説明し、入力・下書きを保持したまま再試行導線を提示 |
| **Offline** | タイトルバーにオフラインバッジを表示し、キャッシュ済み PR をそのまま閲覧可能 |
| **Overflow / Special** | 長いファイルパス・長文行（横スクロール or Word Wrap）・バイナリ・パッチなし・巨大ファイル（遅延描画案内） |
| **Focus / Selected** | `--vsc-focusBorder` の 1px〜2px フォーカスリングを維持、キーボード Tab/Enter/Esc 完結 |

## 5. アクセシビリティ（WCAG 2.2 AA）

- 色だけでなく文字/アイコン（`A`/`M`/`D`/`R`、リスクアイコン＋ラベル、チェックマーク）で状態を伝達
- アイコンのみボタンには `aria-label` を付与
- テーマごとのコントラストは VS Code 本家基準に準拠し、外部テーマの導出配色では明度差で 4.5:1 以上を確保
- テキスト選択・スクロールバー・フォーカスリング・タブ数値も `--vsc-*` から統一
