# polish-vscode-workbench-ux

## お願いの原文

> RVCode（/Users/mahirohiratsuka/Workspace/tool/rv-code）を、docs/workflow.md（お願い駆動開発）と ui-ux-engineering スキルに従って、以下の 2 段階で実装・検証・本番反映（push + Vercel 確認）まで進めてください。
>
> 【前提・制約】
> - 「生成物隠す」チェックボックスは残す。
> - 一時フォルダのモノクロシンボル PNG（/var/folders/zf/ckdch0g96l91d_0z1wr3rqhr0000gn/T/codex-clipboard-92099a2e-9b3e-4fa9-acfa-3243719ae1fb.png）が消える前に assets/branding/ へ保存する。
>
> 【第 1 弾（見た目・操作性・ノイズ撤去）】
> 1. モノクロシンボルを assets/branding/ に保存し、currentColor 追従の SVG ロゴとしてアプリ内で使う。PR 未選択時・タブ全閉じ時の空エディタ背景にも VS Code 風のうっすらした透かしロゴ＋ショートカット案内を出す。
> 2. 「Visual Studio 2019 Dark」テーマを追加する（Dark+ に近いが名前空間・識別子が白系 #DCDCDC、制御キーワード #D8A0DF、クラス #4EC9B0、構造体 #86C691、インターフェース/Enum #B8D7A3、メソッド #DCDCAA、文字列 #D69D85、コメント #57A64A 等）。
> 3. 拡張子ごとのファイルアイコンを軽量 SVG マップで実装する（主要言語＋Unity 系 .cs/.unity/.prefab/.mat/.shader/.meta/.asset 等を網羅し、未知拡張子は汎用アイコンへフォールバック）。
> 4. アプリ独自判定の「AI レビュー要約」「要注意」「リスク」絞り込み・色ドット・リスクバッジを撤去し、Overview を開いたらすぐ PR 説明（Markdown）に入れるようにする（「生成物隠す」は残す）。
> 5. ブラウザ／PWA ショートカットを整備する（PWA 等で届く環境向けに Cmd/Ctrl+W でタブ閉じを入れつつ、通常ブラウザでも確実に効く Alt+W / 単キー w でタブ閉じ、Cmd/Ctrl+P でファイルクイックオープン、[ / ] でタブ切替等）。
> 6. 左ペイン（サイドバー）右端にドラッグリサイズ用ハンドルを追加する（200px〜520px、ダブルクリックで標準幅リセット、localStorage 保存）。

## 解釈

- 第 1 弾として、ノイズ削減・視覚的完成度・VS Code らしい操作性を強化する。
- `public/icon.svg` / `public/icon-*.png`（PWA ホーム画面用立体アイコン・ファビコン）は維持し、アプリ内ロゴ `IconDiffLogo` を `currentColor` 追従のモノクロ SVG にする。
- モノクロシンボル PNG を `assets/branding/rvcode-symbol-mono.png` に保存する。
- 独自の「AI レビュー要約」「要注意」「リスク」絞り込み・ドット・バッジを UI から撤去するが、「生成物隠す」チェックボックスと `src/lib/aiRiskAnalyzer.ts` の分類ロジック（およびアーカイブ済み `breaks.json` との互換）は残す。
- プレイブック適用（`distill.md` / `critique-rubric.md` / `emil-design-eng`）:
  - `distill.md`: Overview の「AI レビュー要約」と要注意カード一覧・差分パンくずのリスクバッジ・サイドバーの「リスク」セグメントボタン/色ドットを削除し、PR 説明（Markdown）への導線を最短化。
  - `emil-design-eng`: `Cmd/Ctrl+P` クイックオープンや `w`/`Alt+W`/`[`/`]` などの高頻度キーボード操作は無アニメーションで即時応答させる。
  - `critique-rubric.md`: 透かし画面でショートカットを認識可能（Recognition rather than Recall）にし、タブ全閉じ時の復帰導線（Overview / PR 一覧を開く）を確保する。

## 先に確かめること

なし

## 判断

- `IconDiffLogo` は `<img>` ではなくインライン SVG（`fill="currentColor"`）としてモノクロシンボルを再現する。理由: 全 77 テーマの明暗背景・透かし opacity に自動追従でき、ネットワーク依存もないため。
- `Overview` タブにも閉じるボタン（`×`）を設け、タブ全閉じ状態をユーザーが実際に作れるようにする。PR を開いた直後は従来どおり `Overview` を開く。
- `aiRiskAnalyzer.ts` のエクスポート関数は維持する。理由: `classifyFile` を「生成物隠す」およびテストフィルタで利用しており、アーカイブ済み `breaks.json` の検証も壊さないため。

## 仮決め

- 【見える】モノクロ SVG ロゴの透かし背景は `opacity: 0.1`・サイズ `132px` とし、下に主要ショートカット（`Cmd/Ctrl+P`・`Alt+W / w`・`[ / ]`・`t`・`Ctrl+B`）を表示する。変え方: `src/components/EditorWatermark.tsx` と `src/styles/workbench.css`。
- 【見える】Quick Open モーダル（`Cmd/Ctrl+P`）はキーボード中心のためアニメーションなしで即時開閉し、上下矢印・`Enter`・`Escape` で操作できる。変え方: `src/components/QuickOpenModal.tsx`。
- 【見える】サイドバー幅は `200px〜520px` の範囲でドラッグリサイズ・ダブルクリックで標準幅 `284px` リセット、キーボード左右矢印は `16px` 単位で調整できる。変え方: `src/App.tsx` と `src/lib/storage.ts`。

## 壊してはいけないこと

- 「生成物隠す」チェックボックスと `classifyFile` の generated/test 分類
- `public/icon.svg`・`public/icon-*.png`（PWA マニフェスト・SW キャッシュ）
- 既存ショートカット（`t`, `s`, `j`, `k`, `v`, `Ctrl+B`, `Escape`）

## 確かめていないこと

なし

## 別の AI のレビュー

`research` サブエージェントによる独立レビュー（Critical 0 / Major 4 / Minor 10）を受け、以下を修正・確認済み。

- **[Major] macOS の Option(Alt)+W が `e.key === '∑'` で反応しない** → `e.code === 'KeyW'` も判定に追加し、`tests/app.test.tsx` で `{ key: '∑', code: 'KeyW', altKey: true }` を検証。
- **[Major] `Alt+ArrowLeft/Right`・`Alt+W` が入力欄フォーカス中を除外していない** → `!inEditable` ガードを追加し、単語移動との衝突を解消。
- **[Major] Overview タブを閉じた後に他タブが開いていると戻り導線がない** → `FileTreeSidebar` ヘッダーと `QuickOpenModal` 先頭に `Overview` 復帰導線を追加。
- **[Major] スマホ時の空タブ案内文が矛盾** → `EditorWatermark` の `no-tabs` 分岐に `isPhone` 文言を追加。
- **[Minor] `activePr === null` 時の `Cmd/Ctrl+P` preventDefault、リサイズ中アンマウントの `dc-is-resizing` 解除、単クリック時の不要保存、`QuickOpenModal` の ARIA（`aria-activedescendant` 等）とファイル名一致優先ソート、タッチ端末リサイズ幅（12px）、ライトテーマでの `FileIcon` 視認性改善、`assets/branding/rvcode-symbol-mono.png` の権限 `0644` 化、未使用 `analysis` prop / `code` shape / `buildAiDiffDigest` 呼出の整理、重複 `.dc-modal-backdrop.is-instant` 削除** → すべて修正済み。
- 見送った Minor: `.dc-risk-pill` クラス改名・タブバー `role="presentation"` 整理・小サイズバッジ文字調整は既存 CSS 影響を避け第 2 弾以降で必要に応じ検討。

