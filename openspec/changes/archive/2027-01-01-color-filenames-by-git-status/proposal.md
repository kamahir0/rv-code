# color-filenames-by-git-status

## お願いの原文

> add, modify, deleteのアイコンこそ消したが、ファイル名のテキスト色は3つに応じた色にする

## 解釈

- `A` / `M` / `D` / `R` の文字バッジは出さないまま、ファイルツリー・タブバー・クイックオープンのファイル名テキスト色を VS Code テーマの Git 変更種別色（`--vsc-git-added` / `--vsc-git-modified` / `--vsc-git-deleted` / `--vsc-git-renamed`）で色分けする。
- 選択行（`.dc-file-row.is-active` / `.dc-quickopen-item.is-active`）は青背景上でのコントラスト確保のため `--vsc-list-active-fg` を維持する。

## 先に確かめること

なし

## 壊してはいけないこと

- `A`/`M`/`D`/`R` 文字バッジ（`.dc-status-letter`）を出さないこと
- 選択行でのテキスト可読性を維持すること

## 判断

- `dc-name-added` / `dc-name-modified` / `dc-name-removed` / `dc-name-renamed` の 4 クラスを `--vsc-git-*` 変数に割り当て、テーマ切替（Dark+ / Light+ / VS 2019 Dark 等）に自動追従させる。

## 仮決め

- なし（`renamed` も既存の `--vsc-git-renamed` を流用して統一）

## 確かめていないこと

なし

## 別の AI のレビュー

`research` サブエージェントによる独立レビュー結果（Blocker/High なし）:
- **[Medium] Dark+ の `--vsc-git-deleted` と `.is-viewed` の `opacity: 0.72` 併用時のコントラスト** → VS Code 標準配色（C8）との整合を優先し、今回は既存の `--vsc-git-*` をそのまま使用。視認性が気になる場合に別変更で微調整する。
- **[Low] `statusNameClass` の 3 箇所重複・`QuickOpenModal` / `removed` / `renamed` 個別テスト未追加** → 動作・詳細度・フォールバックはいずれも問題ないことを確認済み。規模を抑えるため今回見送り。

