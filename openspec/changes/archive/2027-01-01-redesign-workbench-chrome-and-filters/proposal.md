# ワークベンチ骨格刷新（フッター廃止・タブバー統合・フィルタ意味論分離・All チェックリスト拡張子フィルタ）

## お願いの原文

> - 全て、未確認、リスク、テスト　とかに近い辺りに並んで同じデザインのボタンで「生成物隠す」「拡張子除外」があるのってデザイン的に問題無いと気づかなかったの？
> - 拡張子除外は、よくあるのでallという項目があってそれを選択している状態がデフォルト、.csをタップするとallからチェックが外れて.csだけになる、ここで.mdをタップすると.mdにもチェックが付く、全部チェック外すと勝手にallにチェックが付く、みたいな。
> - レビュー画面のコードの部分は特にだが、縦幅を最大限に確保したい。詰められる余地あるかなこれ以上
> - フッターいらないかも。VSCode感を出すためだけに存在している感。ヘッダーもなんか改善しようはありそう。
>
> 進めて

## 解釈

- 既存骨格への増築をやめ、`ui-ux-engineering`＋`impeccable`（`operate.md` / `distill.md` / `layout.md` / `craft-floor.md`）に基づき、**RVCode のレイアウト骨格・フィルタ意味論・コード縦幅**を根本から見直す。
- **サイドバーのフィルタ意味論を視覚分離**する:
  - 排他切替（`すべて / 未確認 / リスク / テスト`）→ 単一行セグメントタブ
  - 複数選択の絞り込み（`拡張子`）→ ドロップダウン開閉＋チェックボックス列
  - 真偽 ON/OFF（`生成物隠す`）→ ネイティブチェックボックス
- **拡張子フィルタを「`All` 既定＋チェックボックス複数選択（全解除で自動 `All`）」へ刷新**する（除外モデルから直感的な包含モデルへ切替。PR 切替時は自動で `All` にリセットして 0 件迷子を防ぐ）。
- **フッター（`StatusBar`）を廃止**し、オフライン状態のみ `TitleBar` にバッジ表示する。
- **上部 3 段バー（`TitleBar` + `TabBar` + sticky `DiffHeader`）を 2 段へ統合**し、差分表示操作を `EditorTabBar` 右端へ集約（スマホ幅はオーバーフローを逃がす `position: fixed` の `表示設定` ポップオーバー）。`DiffViewer` 上部はスクロールで抜ける薄い非固定パンくず（ファイルパス・統計・リスク）にし、コード領域の縦幅を最大化する。
- `PrOverview` の均等 5 枚メトリクスカード（AI っぽいカード羅列）を 1 行のインライン集計バーへ簡素化する。

## 判断

- **拡張子フィルタは PR スコープの包含モデル（`All` 既定・複数チェック可・全解除で自動 `All`）とする**（不採用: `localStorage` 永続の除外モデル）:
  - 理由: PR ごとに拡張子構成が異なるため永続除外は他 PR での見落とし原因になりやすく、ユーザーの提示した `All` チェックボックス方式が最も定番で予測可能なメンタルモデルのため。
- **フッター（`StatusBar`）は完全削除する**:
  - 理由: 表示項目がブランチ・進捗・Split/Unified・言語・テーマと他箇所の完全重複であり、縦 26px を消費するだけの飾りになっていたため。
- **`DiffHeader` の sticky ツールバーを廃止し、`EditorTabBar` 右端へ統合する**:
  - 理由: 本家 VS Code と同じく上部固定バーを 2 段以内に収めることで、デスクトップで +96px 前後・スマホで +110px 前後のコード縦幅を確保でき、`OverviewRuler` も `top: 0` からヘッダ干渉なしで配置できるため。
- **適用したプレイブックと判断（空読防止記録）**:
  - `impeccable/reference/operate.md`・`distill.md`・`layout.md`・`craft-floor.md` を適用し、**削除**: `StatusBar`・sticky `DiffHeader`・重複した「確認済みにする」ボタン・`PrOverview` の 5 枚カード枠・拡張子カスタムテキスト入力。**統合**: `Split/Unified`・`全体表示`・`Wrap`・`空白無視` を `EditorTabBar` 右端へ。**分離**: サイドバーの排他タブ／ドロップダウン／チェックボックス。

## 仮決め

- 【見える】拡張子フィルタは PR を切り替えると自動で `All` に戻る（未対応拡張子の選択状態で 0 件になるのを防ぐ）。変え方: `src/App.tsx` の PR 切替時リセット処理と `src/components/FileTreeSidebar.tsx` を編集する。
- 【見える】スマホ幅（`< 700px`）の差分表示オプション（`全体表示 / 折り返し / 空白無視`）は `EditorTabBar` 右端の `表示` ボタン（`aria-label="差分表示設定"`）からポップオーバーで開く。変え方: `src/components/EditorTabBar.tsx` を編集する。
- 【見える】PR 概要上部の 5 枚メトリクスカードは 1 行インラインサマリーへ簡素化し、`DiffViewer` の「確認済みにする」は下部操作バーへ一本化する。変え方: `src/components/PrOverview.tsx`, `src/components/DiffViewer.tsx` を編集する。

## 壊してはいけないこと

- 既存のファイル全体差分・Overview Ruler・新規/削除ファイル自動全幅・階層ツリー・フォルダ一括既読・GFM Markdown・76 テーマ・Shiki ハイライト・認証を壊さないこと。
- キーボード操作（`t`, `s`, `j`, `k`, `Esc`）および `aria-pressed` / `aria-expanded` / `aria-label` が維持されること。
- スマホ幅（393px）で横スクロールやポップオーバーの見切れが起きないこと。

## 先に確かめること

なし

## 別の AI のレビュー

新 `ui-ux-engineering` スキルに従い、**2 つの独立レビューを分離実行**した:
1. **ブラインド UX 批評**（`impeccable/reference/critique-rubric.md` 準拠、スクリーンショット 8 枚と実測クローム高さのみで評価）: Critical 0 / Major 6 / Minor 9
   - `レビュー送信` の CTA 強調がテーマ・ファイルで揺れていた問題 → 全件確認済みまたは下書きありまでセカンダリ表示に統一。
   - デスクトップ `EditorTabBar` で `Split | Unified` と ON/OFF ボタンが混在していた問題 → 縦セパレータ＋チェックボックス群（`全体表示 / 折り返し / 空白無視`）へ明確に分離し、新規/削除ファイルでは `空白無視` も非表示化。
   - 拡張子チェックリストがインライン展開でツリーを押し下げ、`All` の部分選択状態が分かりづらかった問題 → フローティングドロップダウン化、`All` 下にセパレータ＋ネイティブ `indeterminate`（`[–]`）表示、`生成物隠す (N)` 件数の動的更新を適用。
   - スマホ `393px` の二重ガター・タブ切れ・アイコンのみボタン問題 → スマホ単一ガター化＋10px Overview Ruler、タブ右端フェードマスク＋`概要` ラベル、下部ボタンの短ラベル（`^ 前 / v 次 / ← 戻る`）を適用。
   - `PrOverview` 説明欄の幅不一致 → `AI レビュー要約` と同じ全幅に整合。
2. **独立コード・スペック監査**: High 3 / Medium 5 / Low 5
   - `toggleSelectedExtension` の大文字/重複除去バグを修正し回帰テストを追加。
   - スマホ `OverviewRuler` の `env(safe-area-inset-bottom)` 差し引き漏れを修正。
   - スマホ `EditorTabBar` ポップオーバーを `role="dialog"`＋`aria-haspopup`/`aria-controls`＋`Escape` フォーカス復帰＋リサイズ/タブ切替クローズへ修正し、バイナリファイルで `Split | Unified` を非表示化、`fileMap` を `useMemo` 化。
   - `FileTreeSidebar` のセグメントを `role="group"`/`aria-pressed`＋伸縮幅に修正し、`activePrKey` で key リセット、未使用の `excludedExtensions` と `.dc-diff-hint` CSS を削除。
   - `.dc-offline-badge` の WCAG コントラストと `@media (pointer: coarse)` の CSS 詳細度を修正、`DESIGN.md` のオフライン表示記載も更新。

修正後に `npm run verify`・`npm run break`（3/3）・ヘッドレス Chrome 再撮影（コンソール／ページ／横はみ出し／タブはみ出しエラー 0 件）を通過した。

## 確かめていないこと

- 実機 Xiaomi Pad 7 / Android スマホ（ジェスチャーバーの `safe-area-inset-bottom` 含む）でのタッチ操作感と 44px タップ目標の押しやすさ。
- 10 種以上の拡張子を含む大規模 Unity PR での拡張子フローティングチェックリストのスクロール操作感。
- 実環境でのオフライン遷移時のタイトルバー `オフライン` バッジ表示。

## Capabilities

### Modified Capabilities

- `vscode-diff-viewer`: フッター廃止・`EditorTabBar` 統合操作バー・非固定パンくず・Overview Ruler `top: 0` 化による縦幅最大化
- `pr-review-workbench`: 操作モデル別フィルタUI分離・`All` 既定チェックボックス拡張子フィルタ・PR 概要インライン要約
