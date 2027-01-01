# tabbar-wrap-and-autoscroll

## お願いの原文

> ・タブ行のとこにある折り返しトグルを設定モーダルに移動
> ・タブを新たに開くとき、いっぱいタブが出てると開いたタブがビューポート外に出たままでよく分からないことがある。開いたタブはビューポート内に映るようにスクロール位置をセットする
> ・vscodeみたいに、タブ行を1行にしてスクロール可能にするか、複数行可能にしてスクロールしないようにするかの設定を追加

## 解釈

- タブ行（`EditorTabBar`）から「折り返し」トグルを削除し、既存の設定モーダルの「行の折り返し (Wrap)」へ一本化する。スマホ幅で他の差分オプションも無い場合は空の `表示` ポップオーバーボタンも出さない。
- タブが新たに開かれたとき／切り替わったとき、アクティブなタブがビューポート内に収まるよう `scrollIntoView({ block: 'nearest', inline: 'nearest' })` を実行する。
- VS Code の `workbench.editor.wrapTabs` 相当の `wrapTabs` 設定（既定 `false`: 1 行横スクロール / `true`: 複数行折り返し）を設定モーダルの「エディタ表示」に追加し、`localStorage` に永続化する。

## 先に確かめること

なし

## 壊してはいけないこと

- 既定状態（`wrapTabs: false`）で固定クローム高さを維持すること
- 設定モーダルの「行の折り返し (Wrap)」でコードの折り返しを切り替えられること
- プレビュータブ（斜体・入替・固定化）の挙動を壊さないこと

## 判断

- `SettingsModal.tsx` に既に「行の折り返し (Wrap)」があるため、タブバー側の重複トグルを削除して一本化する。
- `wrapTabs` の既定値は VS Code 標準と同じ `false`（1 行で横スクロール）とし、アクティブタブは自動でビューポート内へスクロールさせる。

## 仮決め

- 【見える】設定モーダルのタブ折り返し設定ラベルは「タブを複数行で折り返す」とし、初期値は OFF（1 行で横スクロール）とする。変え方: `src/components/SettingsModal.tsx` と `src/lib/storage.ts`。

## 確かめていないこと

なし

## 別の AI のレビュー

`research` サブエージェントによる独立レビュー（Medium 3 / Low 2）を受け、以下を修正済み。

- **[Medium] デスクトップ幅で単一側／バイナリファイル時に空の `.dc-tabbar-actions` が残る** → `isViewingDiff && showModeToggle` へ統一し、冗長な `showPhoneActions` と未使用 `data-wrap-tabs` を削除。
- **[Medium] `wrapTabs: true` 時の二重ボーダーと縦区切り線の途中切れ** → `.dc-tabbar.is-wrapped` を `align-items: stretch`、`.dc-tabbar-actions` を `align-self: stretch; align-items: flex-start;`、`.dc-tab` の区切りを `box-shadow: inset 0 -1px 0` に修正。
- **[Low] `wrapTabs: true` 時の不要な `scrollIntoView` と右端フェードマスク** → `if (wrapTabs) return;` と依存配列 `[activeTab, wrapTabs]` 化、`scroll-padding-inline: 18px` を追加。
- 見送った点: `.dc-overview-ruler` の `calc()` は実ブラウザでの複数行タブ利用時の見た目確認で問題が出た場合に対応。

