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

変更ファイル一覧はコンパクトな行で表示し、検索・フィルタ操作は必要なときに開けるようにし、表示中の全ファイルが確認済みのフォルダは初期状態で閉じることを MUST 提供する。絞り込み適用中のフォルダ進捗と一括確認は、現在表示されているファイルのみを対象とする。（要件: C1, C2, C4）

#### Scenario: 絞り込みの開閉と条件保持
- **WHEN** 変更ファイル一覧を開き、絞り込みを開いて検索を入力し、閉じる
- **THEN** 初期状態で検索とフィルタは隠れ、開閉後も条件・結果が保持される
- **検証**: 自動 hides filter controls by default and preserves active filters

#### Scenario: 既読フォルダの自動折りたたみと手動展開
- **WHEN** フォルダの配下すべてを確認済みにし、フォルダを開く
- **THEN** 自動で折りたたまれ、手動で再展開できる
- **検証**: 自動 collapses fully viewed folders by default and allows reopening

#### Scenario: 絞り込み中のフォルダ進捗と一括確認
- **WHEN** フォルダ内にフィルタで非表示になっているファイルがある状態でフォルダを一括確認済みにする
- **THEN** 現在表示中のファイルのみを基準に進捗を表示し、一括確認の対象も表示中のファイルのみになる（非表示ファイルは確認済みにならない）
- **検証**: 自動 scopes folder viewed count and bulk toggle to visible filtered files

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

アプリは VS Code 標準の Seti ファイルアイコンテーマ（`seti.woff` + `vs-seti-icon-theme.json`）を用いて拡張子・代表ファイル名を識別表示し、Seti に専用アイコンがない Unity 固有拡張子（`.unity`, `.prefab`, `.mat`, `.meta`, `.asset`, `.shader` 等）は軽量 SVG で補完し、未知拡張子は Seti の既定アイコン（`_default`）へ MUST フォールバックする。ファイルツリー・タブバー・クイックオープンに `A`/`M`/`D`/`R` のステータス文字は表示しない。（要件: C3）

#### Scenario: 既知拡張子と Unity 拡張子・未知拡張子を識別する
- **WHEN** `FileIcon` に `.ts`・`.tsx`・`.cs`・`.json`・`.md`・`package-lock.json`・`Dockerfile`・`.unity`・`.prefab`・`.mat`・`.meta`・`.asset`・`.shader`・`.unknownext` を渡す
- **THEN** 定番言語・代表ファイルは Seti グリフ（`.dc-seti-icon`）、Unity 固有拡張子は軽量 SVG、未知拡張子は `_default`（`generic`）へフォールバックする
- **検証**: 自動 maps unity common and fallback file icons

#### Scenario: ファイル行とタブに A/M/D/R ステータス文字を出さない
- **WHEN** PR を開いて変更ファイル一覧と開いたタブを確認する
- **THEN** `.dc-status-letter` が存在せず、拡張子アイコンとファイル名が近接して表示される
- **検証**: 自動 hides status letters and shows clean file icons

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

### Requirement: GitHub GraphQL による Viewed 状態の双方向同期

アプリは実 GitHub PR の閲覧時、GraphQL API の `viewerViewedState`（ページネーション対応）で Viewed 状態を取得し、`markFileAsViewed` / `unmarkFileAsViewed` で変更を双方向同期しなければならない（MUST）。デモ・オフライン・API 失敗時はローカル保存へフォールバックする。（要件: C5, C6）

#### Scenario: GraphQL で Viewed 状態をページネーション取得・更新する
- **WHEN** `fetchPullRequestViewedStates` と `setPullRequestFileViewedOnGitHub` を呼ぶ
- **THEN** 複数ページの `VIEWED` ファイルを結合して返し、更新時は `markFileAsViewed` / `unmarkFileAsViewed` mutation を送信する
- **検証**: 自動 syncs viewed states via github graphql api

#### Scenario: GraphQL 同期失敗時もローカルの Viewed 状態を維持する
- **WHEN** 実 PR の Viewed 同期が権限不足やネットワークエラーで失敗する
- **THEN** ローカルの状態とキャッシュを失わず、フォールバックした旨をユーザーへ通知する
- **検証**: 自動 falls back to local viewed state when graphql fails

### Requirement: コミット単位の変更ファイルと差分の閲覧

ユーザーは Overview のコミットをクリックしてそのコミットの変更ファイルと差分を閲覧でき、「PR 全体に戻る」操作で PR 全体の表示へ戻れなければならない（MUST）。（要件: C3, C6）

#### Scenario: GitHub API からコミット詳細とファイル一覧を取得する
- **WHEN** `getCommitDetail` でコミット SHA を取得する
- **THEN** `parentSha` と `PrFile[]` に正規化された変更ファイル一覧が返る
- **検証**: 自動 fetches commit detail and files from github api

#### Scenario: Overview のコミットから差分を開き PR 全体に戻る
- **WHEN** ユーザーが Overview でコミットをクリックし、その後「PR 全体に戻る」を押す
- **THEN** そのコミットの差分ファイル一覧に切り替わり、戻ると元の PR 全体ファイル一覧に復帰する
- **検証**: 自動 opens commit diff from overview and returns to full pr

### Requirement: PR 上部のマージステータスと Merge 操作

アプリは Open な PR を開いている際、PR 概要の上部に GitHub 本家風の 3 段ステータスボックス（①レビュー状態＋`レビュー / Approve` 操作、②CI チェック結果、③コンフリクト有無＋`Merge` 操作）を MUST 表示する（`TitleBar` に独立 `Approve` ボタンは設けない）。`Merge` は `merge` / `squash` / `rebase` の選択・確認ダイアログ・`headSha` 競合チェックを備える。（要件: C1, C6、合意: github-pr-sync-commits-actions）

#### Scenario: headSha を付けてマージし、409 競合時に明確なエラーを返す
- **WHEN** `mergePullRequest` が成功するとき、または 409 競合応答を受けるとき
- **THEN** 成功時は `sha`・`merge_method` を送信して完了し、409 時は HEAD 更新による再読込案内を含むエラーを投げる
- **検証**: 自動 merges pull request with head sha and handles 409 conflict

#### Scenario: マージステータスバーを表示し、Merge 確認からマージできる
- **WHEN** ユーザーが Overview の 3 段ステータスボックスで `レビュー / Approve` から `Approve` を確定し、その後 `Merge` を押して方式選択・確定する
- **THEN** `TitleBar` に独立 `Approve` ボタンはなく、ステータス行が `Approved` に更新され、`Merge` 確定後に PR 状態が `Merged` になる
- **検証**: 自動 shows merge status bar and merges demo pr

### Requirement: PR 開封時に特定ファイルのタブを自動で開かない

アプリは PR を開いた直後（およびコミット閲覧から PR 全体に戻った直後）、`Overview` タブのみを表示し、特定の 1 ファイルのタブを自動で開いてはならない（MUST NOT）。（要件: C1, C3）

#### Scenario: PR 開封直後は Overview タブのみが開いている
- **WHEN** ユーザーがデモ PR または別 PR を開く
- **THEN** タブバーには `Overview` タブのみが表示され、ファイルタブは 0 個である
- **検証**: 自動 does not pre-open a file tab when opening a pull request

### Requirement: コミット一覧の時系列タイムライン表示

PR 概要のコミット一覧は、ノード・縦線・下向き矢印・著者・日時・`HEAD` バッジを備えたタイムライン形式で MUST 表示する。冗長な「古い順 → 最新」注記は表示せず、6 件以上のコミットがある場合は中間コミットを省略し、クリックで展開・折りたたみできるようにする。（要件: C3, C6）

#### Scenario: コミット一覧に時系列矢印と HEAD バッジを表示する
- **WHEN** 複数コミットを含む PR の Overview を開く
- **THEN** `コミット履歴` リストにコミット間の下向き矢印と最新コミットの `HEAD` バッジが表示され、「古い順 → 最新」注記は表示されず、クリックでコミット差分へ遷移できる
- **検証**: 自動 renders commit timeline with arrows and head badge

#### Scenario: 6 件以上のコミットは中間を省略しクリックで展開できる
- **WHEN** 6 件以上のコミットを含む PR の Overview を開く
- **THEN** 先頭 1 件と末尾 3 件のみが表示され、中間コミットは「他 N 件のコミットを表示」ボタンで展開・折りたたみできる
- **検証**: 自動 collapses middle commits when there are more than 5 commits and expands on click

### Requirement: Git 変更種別に応じたファイル名のテキスト色

アプリは `A`/`M`/`D`/`R` のステータス文字を出さず、ファイルツリー・タブバー・クイックオープンのファイル名テキスト色を Git 変更種別に応じたテーマ変数（`--vsc-git-added` / `--vsc-git-modified` / `--vsc-git-deleted` / `--vsc-git-renamed`）で MUST 色分けする。選択中のリスト行は `--vsc-list-active-fg` で可読性を維持する。（要件: C3）

#### Scenario: 追加・変更・削除に応じた色クラスを付与する
- **WHEN** ファイルツリーで PR のファイル一覧を確認し、ファイルを開いてタブを確認する
- **THEN** `.dc-status-letter` は 0 件で、`added` のファイル名に `dc-name-added`、`modified` のファイル名に `dc-name-modified` が付与される
- **検証**: 自動 colors filenames by git status without status letters

### Requirement: VS Code 風プレビュータブ（斜体・入替・固定化）

アプリはファイルをクリックして開いた際にプレビュータブ（テキスト斜体）として表示し、プレビュー中に別の未オープンファイルをクリックすると元のプレビュータブをその位置で入れ替えなければならない（MUST）。同じファイルまたはプレビュータブ自身を再度クリックしたとき、ファイル行をダブルクリックしたとき、またはコメント下書きを保存したときは固定タブ（非斜体）にし、以後は他ファイルを開いても残さなければならない（MUST）。（要件: C1, C3）

#### Scenario: プレビュータブの入替・再クリック固定・固定タブ保持
- **WHEN** ファイル A をクリックし、次にファイル B をクリックし、さらにファイル B をもう一度クリックしたあとファイル C をクリックする
- **THEN** A→B で A が消えて B が斜体タブになり、B 再クリックで斜体が外れて固定化され、C を開いても B は残って C が斜体タブで追加される
- **検証**: 自動 supports vscode style preview tab replace and pin

#### Scenario: 斜体タブ自体をクリックして固定化する
- **WHEN** プレビュータブ（斜体）のボタンをクリックする
- **THEN** 斜体状態（`is-preview`）が解除され、別ファイルを開いてもそのタブが残る
- **検証**: 自動 pins preview tab when clicking the tab itself

### Requirement: タブバーの折り返し設定・折り返しトグル集約・アクティブタブ自動スクロール

アプリはタブ行（`EditorTabBar`）からコードの「折り返し」トグルを除いて設定モーダルの「行の折り返し (Wrap)」へ一本化し、タブを開いた・切り替えた際にアクティブタブをビューポート内へ自動スクロールしなければならない（MUST）。さらに設定モーダルでタブ行の「1 行で横スクロール / 複数行で折り返す（`wrapTabs`）」を切り替え・永続化できなければならない（MUST）。（要件: C2, C3）

#### Scenario: アクティブタブをビューポート内へスクロールし、複数行タブ設定を切り替えられる
- **WHEN** ファイルタブを開き、設定モーダルで「タブを複数行で折り返す」を ON にする
- **THEN** タブバーに「折り返し」トグルはなく、アクティブタブの `scrollIntoView` が `{ block: 'nearest', inline: 'nearest' }` で呼ばれ、`.dc-tabbar` に `is-wrapped` クラスが付与され `localStorage` に `wrapTabs: true` が保存される
- **検証**: 自動 scrolls active tab into view and toggles wrapped tabs setting

### Requirement: Overview からの PR Close / Reopen 操作

PR 概要のマージボックスには、Open 状態の PR を確認付きでクローズする `Close` ボタンと、Closed 状態の PR を再オープンする `Reopen` ボタンを MUST 備える。（要件: C6）

#### Scenario: Overview から PR を確認付きでクローズし再オープンできる
- **WHEN** Open な PR の Overview で `Close` → `クローズする` を押し、その後 `Reopen` を押す
- **THEN** PR 状態が `Closed` になり `Merge` ボタンが隠れ、`Reopen` で再び `Open` に戻る
- **検証**: 自動 closes and reopens PR from overview with inline confirmation

#### Scenario: GitHub API で PR の open/closed 状態を更新できる
- **WHEN** `updatePullRequestState` を呼び出す
- **THEN** `PATCH /repos/{owner}/{repo}/pulls/{number}` を送信し、403 エラー時は日本語で権限エラーを返す
- **検証**: 自動 updates pull request state (close / reopen) and handles 403

### Requirement: Overview からの Draft / Ready for review 切替

PR 概要のマージボックスは、Draft 状態の Open PR に `Ready for review` ボタンを、非 Draft の Open PR に確認付きの `Convert to draft` ボタンを MUST 備え、GitHub GraphQL API（`markPullRequestReadyForReview` / `convertPullRequestToDraft`）で状態を切り替える。（要件: C6）

#### Scenario: Draft PR を Ready for review にし再び Convert to draft できる
- **WHEN** Draft PR の Overview で `Ready for review` を押し、その後 `Convert to draft` → `Draft に戻す` を押す
- **THEN** Draft 解除で `Merge` ボタンが表示され、`Convert to draft` で再び `Ready for review` 表示に戻る
- **検証**: 自動 displays stacked PR map, navigates layers, and toggles Draft/Ready state

#### Scenario: GraphQL Mutation で Draft 状態を切り替えられる
- **WHEN** `setPullRequestDraftState` を `draft: false` / `draft: true` で呼び出す
- **THEN** それぞれ `markPullRequestReadyForReview` / `convertPullRequestToDraft` を送信する
- **検証**: 自動 toggles pull request draft state via graphql mutations

### Requirement: Stacked PRs の検出・Stack Map 表示・層移動

同一リポジトリ内で `baseRef` ↔ `headRef` が連鎖する 2 件以上の Pull Request を Stacked PRs として検出し、Overview に Stack Map（`Stack X/Y`・現在層ハイライト・クリック移動・`↑ 前`/`↓ 次`）を、PR 一覧にスタック位置バッジを、`Shift+J`/`Shift+K` で次/前の PR への移動を MUST 提供する。単独 PR では Stack Map を表示しない。（要件: C3, C6）

#### Scenario: 3 層スタックの解決と循環参照の安全な処理ができる
- **WHEN** `main ← #1 ← #2 ← #3` の PR 群と単独 PR を `resolvePrStack` に渡す
- **THEN** `#2` では `baseBranch: main`, `total: 3`, `currentIndex: 1`, `prevPr: #1`, `nextPr: #3` を返し、単独 PR では `null` を返す
- **検証**: 自動 resolves a 3-PR stack chain and prev/next navigation links

#### Scenario: 循環参照を安全に処理しサイドバー位置バッジを計算できる
- **WHEN** 循環するブランチ参照を含む PR 群と単独 PR を `resolvePrStack` / `computeStackPositions` に渡す
- **THEN** 無限ループせずスタック位置を返し、単独 PR にはバッジを付けない
- **検証**: 自動 handles cyclic branch references safely and computes sidebar positions
