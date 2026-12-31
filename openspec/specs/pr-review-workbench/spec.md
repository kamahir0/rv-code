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

### Requirement: AI 作成コード向けリスク解析とノイズ分離

アプリは外部 LLM に依存せず差分テキストから決定的なリスク指標とファイル種別（source / test / config / generated）を MUST 算出・フィルタリングできる。（要件: C1）

#### Scenario: ロックファイルや生成物を generated に分類する
- **WHEN** `package-lock.json` や `dist/bundle.min.js` が変更ファイルに含まれる
- **THEN** `generated` として分類され、ノイズ非表示フィルタで一覧から折りたためる
- **検証**: 自動 classifies lockfiles and minified bundles as generated

#### Scenario: テスト削除と型回避コメントをリスク検出する
- **WHEN** テストファイルに削除行があり、別ファイルに `as any` や `@ts-ignore` や `TODO` が追加されている
- **THEN** `test-deletion` および `type-or-lint-bypass` のリスクフラグが付与される
- **検証**: 自動 detects test deletions and type bypass additions

#### Scenario: リスク付きフィルタで要確認ファイルに絞り込める
- **WHEN** ユーザーがファイルツリーで「リスク」フィルタを選択する
- **THEN** リスクフラグのあるファイルのみが表示され、ロックファイル等のノイズは隠れる
- **検証**: 自動 filters file tree by risk flags in ui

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
