## ADDED Requirements

### Requirement: 階層ディレクトリツリー・フォルダ一括既読・拡張子除外フィルタ・GFM Markdown 描画

アプリは入れ子ディレクトリツリー（単一子フォルダ圧縮対応）とフォルダ単位の一括確認済み操作、Unity `.meta` 等の拡張子除外フィルタ、および XSS 安全な GFM Markdown 描画を MUST 提供する。（要件: C1, C3, C6）

#### Scenario: ネストされたフォルダツリーと単一子フォルダ圧縮を構築する
- **WHEN** `Assets/Scripts/Player/Move.cs` や `Assets/Scripts/Player/Jump.cs` を含むファイル一覧を `buildNestedFileTree` へ渡す
- **THEN** 単一子フォルダが `Assets/Scripts/Player` に圧縮された階層ツリーが返り、`allFilenames` に配下全ファイルが含まれる
- **検証**: 自動 builds nested folder tree with compact single child folders

#### Scenario: Unity の meta などの拡張子でファイルを除外できる
- **WHEN** 除外拡張子リストに `.meta`（大文字・ドットなし指定含む）を渡してフィルタする
- **THEN** `.meta` ファイルが除外され、他のソースファイルは保持される
- **検証**: 自動 filters files by excluded extensions such as unity meta

#### Scenario: UI 上でフォルダ一括既読と拡張子除外フィルタを操作できる
- **WHEN** ファイルツリーでフォルダの一括確認済みボタンを押す、または拡張子除外パネルで拡張子を除外する
- **THEN** フォルダ配下全ファイルが確認済みになり、除外拡張子のファイルが一覧から隠れる
- **検証**: 自動 toggles folder bulk viewed state and excludes files by extension

#### Scenario: GFM テーブル・チェックリスト・コードブロックを安全に描画し危険 URL を無害化する
- **WHEN** `MarkdownView` にテーブル・`- [x]` チェックリスト・コードブロック・`javascript:` リンク・生 `<script>` を渡す
- **THEN** テーブル・チェックボックス・コードブロックを正しく描画し、危険 URL と生 HTML タグは無害化される
- **検証**: 自動 renders gfm tables checklists code blocks and sanitizes unsafe links
