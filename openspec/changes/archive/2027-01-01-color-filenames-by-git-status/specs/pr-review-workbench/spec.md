## ADDED Requirements

### Requirement: Git 変更種別に応じたファイル名のテキスト色

アプリは `A`/`M`/`D`/`R` のステータス文字を出さず、ファイルツリー・タブバー・クイックオープンのファイル名テキスト色を Git 変更種別に応じたテーマ変数（`--vsc-git-added` / `--vsc-git-modified` / `--vsc-git-deleted` / `--vsc-git-renamed`）で MUST 色分けする。選択中のリスト行は `--vsc-list-active-fg` で可読性を維持する。（要件: C3）

#### Scenario: 追加・変更・削除に応じた色クラスを付与する
- **WHEN** ファイルツリーで PR のファイル一覧を確認し、ファイルを開いてタブを確認する
- **THEN** `.dc-status-letter` は 0 件で、`added` のファイル名に `dc-name-added`、`modified` のファイル名に `dc-name-modified` が付与される
- **検証**: 自動 colors filenames by git status without status letters
