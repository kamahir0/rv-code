# pr-review-workbench Specification

## Purpose

AI が作成した Pull Request を外出先でも効率的にレビューできるよう、PR 検索・概要・リスク要約・ファイル進捗（Viewed）・インラインコメント下書き・レビュー送信を一貫した操作感で提供する。

## Requirements

### Requirement: Pull Request の検索とクイックオープン

アプリは GitHub PR の URL、`owner/repo#番号`、`owner/repo/pull/番号` を解析して PR を開き、キュー別の PR 一覧を MUST 閲覧できる。（要件: C6）

#### Scenario: 多様な PR 入力形式を解析する
- **WHEN** ユーザーが GitHub URL、`owner/repo#42`、または `owner/repo/pull/42` を入力する
- **THEN** 正しく `owner`・`repo`・`number` を抽出し、不正な文字列は null を返す
- **検証**: 自動 parses pr urls and shorthand references

#### Scenario: デモまたは取得済み PR を切り替えて閲覧できる
- **WHEN** ユーザーが PR 一覧から別の PR を選択する
- **THEN** 選択した PR の概要・差分ファイル・CI チェック・コミット・会話コメントが表示される
- **検証**: 自動 switches between pull requests and shows overview

#### Scenario: ページネーションされた PR 変更ファイルを全件取得する
- **WHEN** GitHub API が Link ヘッダー付きの複数ページ応答を返す
- **THEN** 次ページを順に辿り、全変更ファイルを結合して返す
- **検証**: 自動 fetches all paginated pull request files

### Requirement: Viewed 進捗管理とインラインコメント・レビュー送信

アプリは HEAD SHA 単位でファイルの Viewed 状態を永続化し、インラインコメント下書きとレビュー送信を MUST サポートする。（要件: C1, C6）

#### Scenario: HEAD SHA が変わると Viewed 状態がリセットされる
- **WHEN** 同じ PR でも新しいコミットで `headSha` が更新される
- **THEN** 古い SHA に紐づく Viewed 状態は新 SHA には引き継がれない
- **検証**: 自動 scopes viewed state strictly by head sha

#### Scenario: インラインコメント下書きを保存してレビューモーダルで確認できる
- **WHEN** ユーザーが差分行の `+` からコメントを下書き保存し、レビュー送信モーダルを開く
- **THEN** 下書き件数バッジとモーダル一覧にコメントが表示され、Approve / Comment / Request Changes を選んで送信できる
- **検証**: 自動 drafts inline comment and opens review submit modal

### Requirement: 状態に応じた操作制御とリポジトリ絞り込み・送信前検証

アプリは未ログイン時の不要なナビ非表示、リポジトリ一覧の絞り込みと戻りパンくず維持、および `APPROVE` 以外の空レビュー送信防止を MUST 行う。（要件: C1, C5, C6）

#### Scenario: リポジトリタブで絞り込みができ、リポジトリ選択後もタブ表示と戻り導線を維持する
- **WHEN** ユーザーが `リポジトリ` タブで検索文字列を入力してリポジトリを選択する
- **THEN** 一覧がリポジトリ名・説明で絞り込まれ、選択後も `リポジトリ` タブが維持されて `リポジトリ一覧` へ戻る導線とリポジトリ名が表示される
- **検証**: 自動 filters repositories and preserves repo tab breadcrumb on selection

#### Scenario: 本文も下書きも空のまま Comment または Request changes を送信できない
- **WHEN** 総評コメントが空かつインライン下書きが 0 件の状態でレビュー送信モーダルを開く
- **THEN** `Comment` と `Request changes` では送信ボタンが無効化され、`Approve` を選ぶと有効化される
- **検証**: 自動 prevents empty comment or request changes review submission

#### Scenario: 未ログインの Welcome 画面ではログイン必須ナビを表示しない
- **WHEN** 未ログイン状態で Welcome 画面を表示する
- **THEN** サイドバー開閉ボタン・Activity Bar・モバイル下部ナビ・ドロワー暗幕が表示されない
- **検証**: 自動 hides unauthenticated navigation controls on welcome screen

### Requirement: 階層ディレクトリツリー・フォルダ一括既読・All 拡張子フィルタ・GFM Markdown 描画

アプリは入れ子ディレクトリツリー（単一子フォルダ圧縮対応）とフォルダ単位の一括確認済み操作、`All` 既定＋チェックボックス複数選択式の拡張子フィルタ、操作モデル別に視覚分離されたサイドバーフィルタ UI、および XSS 安全な GFM Markdown 描画を MUST 提供する。（要件: C1, C3, C6）

#### Scenario: ネストされたフォルダツリーと単一子フォルダ圧縮を構築する
- **WHEN** `Assets/Scripts/Player/Move.cs` や `Assets/Scripts/Player/Jump.cs` を含むファイル一覧を `buildNestedFileTree` へ渡す
- **THEN** 単一子フォルダが `Assets/Scripts/Player` に圧縮された階層ツリーが返り、`allFilenames` に配下全ファイルが含まれる
- **検証**: 自動 builds nested folder tree with compact single child folders

#### Scenario: 拡張子フィルタは All 既定で個別選択でき、全解除で自動で All に戻る
- **WHEN** `toggleSelectedExtension` と `filterFilesBySelectedExtensions` で `[]`（All）→ `.cs` 選択 → `.md` 追加選択 → 両方解除を行う
- **THEN** 初期状態は全ファイル表示、`.cs` のみ選択時は `.cs` ファイルのみ、`.cs`+`.md` 選択時は両方、両方解除時は自動で `[]`（All）に戻り全ファイル表示になる
- **検証**: 自動 selects extensions with all default and restores all when cleared

#### Scenario: UI 上でフォルダ一括既読とチェックボックス拡張子フィルタを操作できる
- **WHEN** サイドバーでフォルダの一括確認済みボタンを押す、または拡張子ドロップダウンで `All` から `.ts` / `.json` を切り替える
- **THEN** フォルダ配下全ファイルが確認済みになり、`.ts` のみ選択時は `All` が外れて `.json` が隠れ、全解除で `All` に戻る
- **検証**: 自動 toggles folder bulk viewed state and filters files by extension checklist

#### Scenario: GFM テーブル・チェックリスト・コードブロックを安全に描画し危険 URL を無害化する
- **WHEN** `MarkdownView` にテーブル・`- [x]` チェックリスト・コードブロック・`javascript:` リンク・生 `<script>` を渡す
- **THEN** テーブル・チェックボックス・コードブロックを正しく描画し、危険 URL と生 HTML タグは無害化される
- **検証**: 自動 renders gfm tables checklists code blocks and sanitizes unsafe links

### Requirement: Changed Files のファイル名検索

アプリは現在の PR の変更ファイルを、入力したファイル名やパスの部分一致で即時検索し、既存の絞り込み条件と組み合わせ、検索結果の件数と対象ファイルを MUST 表示する。検索欄はパスも対象であることを明示する。（要件: C1, C2, C6）

#### Scenario: フォルダの開閉状態によらず検索結果を表示する
- **WHEN** 変更ファイルのフォルダを閉じて、検索欄にファイル名の一部を入力する
- **THEN** 一致するファイルと結果件数が表示され、入力を消すと元のフォルダの開閉状態へ戻る
- **検証**: 自動 shows file search results regardless of collapsed folders

### Requirement: 変更ファイル一覧の情報密度と既読フォルダの初期表示

変更ファイル一覧はコンパクトな行で表示し、検索・フィルタ操作は必要なときに開けるようにし、全ファイルが確認済みのフォルダは初期状態で閉じることを MUST 提供する。（要件: C1, C2, C4）

#### Scenario: 絞り込みの開閉と条件保持
- **WHEN** 変更ファイル一覧を開き、絞り込みを開いて検索を入力し、閉じる
- **THEN** 初期状態で検索とフィルタは隠れ、開閉後も条件・結果が保持される
- **検証**: 自動 hides filter controls by default and preserves active filters

#### Scenario: 既読フォルダの自動折りたたみと手動展開
- **WHEN** フォルダの配下すべてを確認済みにし、フォルダを開く
- **THEN** 自動で折りたたまれ、手動で再展開できる
- **検証**: 自動 collapses fully viewed folders by default and allows reopening

#### Scenario: 絞り込み中のフォルダ進捗と一括確認
- **WHEN** フォルダ内にフィルタで非表示になっているファイルがある
- **THEN** 全配下ファイルを基準に進捗を表示し、一括確認の対象も全配下ファイルになる
- **検証**: 自動 uses the full folder for viewed counts even when filters hide files

### Requirement: 設定とテーマ選択のモーダル統一

設定とテーマ選択は同じモーダル形式で MUST 提供し、テーマ選択を通常の操作で開く際に文字入力へ自動フォーカスしてはならない。（要件: C2, C4）

#### Scenario: 設定からテーマモーダルへ移動し復帰する
- **WHEN** 設定を開き、テーマ変更を選択する
- **THEN** テーマモーダルが表示され、検索入力に自動フォーカスせず、閉じると設定に戻り、設定を閉じると元のサイドバーへ戻る
- **検証**: 自動 opens settings and theme as dialogs without focusing search

#### Scenario: テーマモーダルと拡張子リストの Escape 処理
- **WHEN** 拡張子リストが開いている状態でキーボードショートカットからテーマモーダルを開いて Escape を押す
- **THEN** テーマモーダルを優先して閉じ、拡張子リストを開いたままにする
- **検証**: 自動 closes the theme dialog before a background extension list on Escape

### Requirement: 生成物の分類とノイズ非表示

アプリは外部 LLM に依存せず差分テキストからファイル種別（source / test / config / generated）を算出し、「生成物隠す」チェックボックスでノイズファイルを一覧から MUST 隠せる。独自の「AI レビュー要約」「要注意」「リスク」フィルタ・色ドット・リスクバッジは UI に表示しない。（要件: C1）

#### Scenario: ロックファイルや生成物を generated に分類する
- **WHEN** `package-lock.json` や `dist/bundle.min.js` が変更ファイルに含まれる
- **THEN** `generated` として分類され、「生成物隠す」チェックボックスで一覧から隠せる
- **検証**: 自動 classifies lockfiles and minified bundles as generated

#### Scenario: テスト削除と型回避コメントをリスク検出する
- **WHEN** テストファイルに削除行があり、別ファイルに `as any` や `@ts-ignore` や `TODO` が追加されている
- **THEN** `aiRiskAnalyzer` は `test-deletion` および `type-or-lint-bypass` を返す（内部ロジック互換）
- **検証**: 自動 detects test deletions and type bypass additions

#### Scenario: UI に独自リスク表示を出さず、生成物隠すフィルタを維持する
- **WHEN** PR を開いて Overview・Changed Files・差分ヘッダーを確認する
- **THEN** 「AI レビュー要約」「要注意」「リスク」ボタン・色ドット・リスクバッジは表示されず、「生成物隠す」チェックボックスでロックファイル等を隠せる
- **検証**: 自動 removes proprietary risk ui while keeping hide generated toggle

### Requirement: モノクロシンボルロゴと空エディタ透かし背景

アプリは `currentColor` に追従するモノクロシンボル SVG ロゴをアプリ内で使用し、PR 未選択時およびタブ全閉じ時のエディタ領域に VS Code 風の透かしロゴとショートカット案内を MUST 表示する。（要件: C2, C3）

#### Scenario: タブをすべて閉じると透かしロゴとショートカット案内が表示される
- **WHEN** ユーザーが Overview を含む開いているタブをすべて閉じる
- **THEN** 透かしロゴと主要ショートカット案内、および Overview を開き直す導線が表示される
- **検証**: 自動 shows watermark and shortcuts when all tabs are closed

### Requirement: 拡張子ごとのファイルアイコン表示

アプリは主要言語および Unity 系拡張子（`.cs`, `.unity`, `.prefab`, `.mat`, `.shader`, `.meta`, `.asset` 等）を軽量 SVG マップで識別表示し、未知拡張子は汎用アイコンへ MUST フォールバックする。（要件: C3）

#### Scenario: 既知拡張子と Unity 拡張子・未知拡張子を識別する
- **WHEN** `FileIcon` に `.cs`・`.unity`・`.prefab`・`.mat`・`.shader`・`.meta`・`.asset`・`.ts`・`.unknownext` を渡す
- **THEN** 各拡張子に応じた `data-icon-kind` を持つ軽量 SVG が描画され、未知拡張子は `generic` にフォールバックする
- **検証**: 自動 maps unity common and fallback file icons

### Requirement: ブラウザ／PWA ショートカットとファイルクイックオープン

アプリは `Cmd/Ctrl+P` でファイルクイックオープンを開き、`Cmd/Ctrl+W` / `Alt+W` / `w` で現在タブを閉じ、`[` / `]` / `Alt+ArrowLeft` / `Alt+ArrowRight` で開いているタブを MUST 切り替えられる。（要件: C2, C3）

#### Scenario: ショートカットでクイックオープン・タブ切替・タブ閉じを実行できる
- **WHEN** ユーザーが `Cmd/Ctrl+P` でファイルを開き、`[` / `]` でタブを切り替え、`Alt+W` または `w` でタブを閉じる
- **THEN** 各操作が即座に反映され、入力欄フォーカス中は単キーショートカットが誤発火しない
- **検証**: 自動 supports quick open tab cycling and tab close shortcuts

### Requirement: サイドバー幅のドラッグリサイズ

デスクトップ表示時、左ペイン（サイドバー）右端のドラッグハンドルで幅を `200px〜520px` の範囲で調整でき、ダブルクリックで標準幅（`284px`）にリセットし、幅を `localStorage` に MUST 保存する。（要件: C3）

#### Scenario: サイドバー幅を調整・リセット・永続化できる
- **WHEN** ユーザーがリサイズハンドルをドラッグまたはキーボード左右矢印で調整し、ダブルクリックする
- **THEN** 幅が `200..520` にクランプされて保存され、ダブルクリックで `284px` に戻る
- **検証**: 自動 resizes resets and persists sidebar width
