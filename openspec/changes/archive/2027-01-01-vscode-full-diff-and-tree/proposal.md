# VS Code 準拠のファイル全体差分・Overview Ruler・拡張子フィルタ・階層ツリー・GFM Markdown

## お願いの原文

> - VSCodeのレビューで好きだったところは、差分がある部分だけでなくファイル全体を標準的に見られるところ、スクローラの付近でうっすらファイル全体のどの辺りに差分があるか見られるところ、新規追加ファイルは自動的に横幅いっぱいの表示になるところ、だった。VSCodeのPRレビューの仕様把握が甘いかもな
> - unityをレビューしてるとmetaが鬱陶しすぎるから、拡張子でファイルをフィルタする機能はあった方がいい
> - ツリー表示になってない、フォルダ単位で既読にできない
> - PR説明文がmarkdown描画に対応していない
>
> 1

## 解釈

- VS Code の PR レビュー体験の核心である **(1) ファイル全体表示の標準化（差分のみへの切替付き）**、**(2) スクロールバー横の Overview Ruler（差分・コメント位置のミニ帯＋クリック/ドラッグ移動）**、**(3) 新規追加 / 全削除ファイルの自動横幅いっぱい表示** を実装する。
- Unity 等のレビューでノイズになりやすい `.meta` などをワンタップで除外・永続保存できる **拡張子除外フィルタ** を追加する。
- フラット 1 段のフォルダ分けを廃止し、**本物の階層ツリー（単一子フォルダ圧縮対応）＋フォルダ単位の一括確認済み（Viewed）** を実装する。
- PR 説明文・会話・インラインコメントで **GFM Markdown（テーブル・チェックリスト・コードブロック・太字/斜体/取消線・引用・リンク・画像）を XSS 安全に描画** する。

## 判断

- **ファイル全体差分は `headSha`（全削除は `baseSha`）の全文 1 リクエスト＋既存 `file.patch` の結合で生成し、メモリキャッシュする**（不採用: `base` と `head` の 2 リクエスト取得＋クライアント全体 diff 再計算）:
  - 理由: API 消費が半分で済み、GitHub の行番号・インラインコメント位置と完全一致し、3,500 行超・バイナリ・取得不可時は安全にパッチ断片表示へ自動フォールバックできるため。
- **GFM Markdown は `marked.lexer()` のトークンを直接 React 要素へ変換する**（不採用: `dangerouslySetInnerHTML` + HTML 文字列サニタイズ）:
  - 理由: 生 HTML を DOM に差し込まないため XSS リスクを構造的に抑えられ、`javascript:` / `data:` 等の危険スキームも確実に遮断できるため。
- **新規追加（`added`）・全削除（`removed`）ファイルは Split モード中でも自動的に単一ペイン全幅表示にする**:
  - 理由: 反対側が全面斜線スペーサーになる無駄をなくし、VS Code のレビュー体験に合わせるため。
- **階層ツリーは VS Code 式の単一子フォルダ圧縮（compact folders）を採用する**:
  - 理由: `Assets/Scripts/Player` のような深い階層がスマホ・タブレットの狭いサイドバーでも縦に間延びせず読みやすいため。

## 仮決め

- 【見える】差分表示は標準で「全体表示（ファイル全文）」とし、ヘッダーの「全体表示 / 差分のみ」ボタンでいつでも切替可能にする（3,500 行超・バイナリ・取得不可時は自動で差分のみ表示へフォールバック）。変え方: `src/lib/storage.ts`, `src/components/DiffViewer.tsx` を編集する。
- 【見える】新規追加ファイル（`added`）および削除ファイル（`removed`）は Split モード中でも自動的に単一ペイン全幅表示とする。変え方: `src/components/DiffViewer.tsx` を編集する。
- 【見える】拡張子除外フィルタは PR 内の拡張子を自動集計してワンタップ除外でき、Unity 用プリセット `.meta` を常備し、除外リストはブラウザに永続保存する。変え方: `src/components/FileTreeSidebar.tsx`, `src/lib/storage.ts` を編集する。

## 壊してはいけないこと

- 既存の行番号・インラインコメント位置・Viewed の SHA スコープ・76 テーマ・Shiki ハイライト・OAuth/PAT 認証を壊さないこと。
- Markdown 描画で `javascript:` / `data:` URL や生 `<script>` が実行されないこと。
- ハンクジャンプ（`j`/`k`・前ハンク/次ハンク）が全体表示中でも各変更ブロックへ正確に飛ぶこと。

## 先に確かめること

なし

## 別の AI のレビュー

独立レビューサブエージェント（`Independent Diff & Tree Reviewer`）で `git diff`・OpenSpec 記録・Markdown XSS 安全性・`breaks.json`・スクリーンショット 6 枚を監査し、指摘された 9 件（High 2 / Medium 4 / Low 3）をすべて修正・再検証した:
- High: `buildFullFileHunk` のゼロコンテキスト追加/削除ハンク（`oldLines === 0` / `newLines === 0`）での `oldLine` ズレをハンク実カウント基準に修正し、回帰テストを追加。
- High: `MarkdownView` で GFM タスクリストの `[x] ` / `[ ] ` 生テキストが重複表示される問題を `case 'checkbox': return null;` で解消し、テストに非表示アサーションを追加。
- Medium: `added`/`removed` ファイルの不要な全文 fetch を抑止。
- Medium: `sanitizeMarkdownUrl` でプロトコル相対 URL（`//`, `/\`）および `<img src>` の `mailto:` を拒否し、外部リンクに `rel="noopener noreferrer"` を付与。
- Medium: デモ `syncQueue.ts` のパッチヘッダ/末尾括弧と `DEMO_FULL_FILES` を完全一致させ、`buildFullFileHunk` の範囲チェックも実パース行番号基準に修正。
- Medium: `.dc-overview-ruler` の sticky `top` を実測ヘッダ高さへオフセットし、スクロール時にヘッダ裏へ潜る問題を解消（スマホ幅は 16px に拡大）。
- Low: `added`/`removed` の単一ペイン表示時は `TitleBar` / `StatusBar` の `Split | Unified` 切替を非表示化。
- Low: `OverviewRuler` をキーボード操作可能な `slider`（`tabIndex={0}`・`aria-valuenow` 更新）にし、`.dc-ext-panel` に `role="region"`、拡張子チップに `aria-pressed`、カスタム入力にバリデーションエラー表示を追加。
- Low: `handleLoadFullFile` の依存配列をプリミティブ値へ細分化して不要な再取得を抑止し、未使用の `expandError` を削除、`MarkdownView` に `def` 無視と `<ol start>` を追加。

修正後に `npm run verify`（全テスト・型・ビルド・OpenSpec strict）、`npm run break`（3/3）、ヘッドレス Chrome 再撮影（チェックリスト・スクロール時 Overview Ruler・単一ペインヘッダー・スマホ 393px）で全項目通過を確認した。

## 確かめていないこと

- 実 GitHub リポジトリ上の大規模マルチハンク PR（特に `-U0` 相当のゼロコンテキストハンクや 3,500 行超ファイル）での全体表示フォールバック挙動。
- 実際の Unity リポジトリ PR（`.meta` が大量に含まれる PR）での拡張子除外・階層ツリー一括既読の操作感。
- Xiaomi Pad 7 実機ブラウザでの Overview Ruler のタッチドラッグ感・スクロール追従。

## Capabilities

### Modified Capabilities

- `vscode-diff-viewer`: ファイル全体差分・Overview Ruler・新規/削除ファイルの自動全幅表示
- `pr-review-workbench`: 階層ディレクトリツリー・フォルダ一括既読・拡張子除外フィルタ・GFM Markdown 描画
