## REMOVED Requirements

### Requirement: AI 作成コード向けリスク解析とノイズ分離

**Reason**: ユーザー指示により、アプリ独自の「AI レビュー要約」「要注意」「リスク」絞り込み・色ドット・リスクバッジを UI から撤去し、Overview を開いたら即 PR 説明（Markdown）に入れるようにするため。「生成物隠す」チェックボックスは維持する。

## ADDED Requirements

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
