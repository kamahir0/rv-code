## REMOVED Requirements

### Requirement: 階層ディレクトリツリー・フォルダ一括既読・拡張子除外フィルタ・GFM Markdown 描画
**Reason**: 拡張子フィルタを除外式から直感的な `All` 既定＋チェックボックス複数選択の包含式へ刷新し、サイドバーの操作モデル別 UI 分離も明記するため。
**Migration**: `階層ディレクトリツリー・フォルダ一括既読・All 拡張子フィルタ・GFM Markdown 描画` 要件に置き換える。

## ADDED Requirements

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
