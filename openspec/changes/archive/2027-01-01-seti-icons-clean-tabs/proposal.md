# seti-icons-clean-tabs

## お願いの原文

> - ファイル名と拡張子アイコンの間のadd, modifyみたいな意味のa,mなどのアイコンが不要。あとアイコンとファイル名の間の隙間も空きすぎかも
> - 拡張子アイコンはvscodeと同じデザインにするのは流石に厳しいか？
> - あと、なんかPRを開いた時にPRごとに特定の１ファイルのタブが最初から出た状態になる。バグっぽく見えるから無くしたい

## 解釈

- `microsoft/vscode` 公式（MIT ライセンス）の標準ファイルアイコンテーマ Seti（`seti.woff` + `vs-seti-icon-theme.json`）を同梱し、`fileNames` → `fileExtensions` → `languageIds`（`detectLanguage` 経由）→ `_default` の順で解決して VS Code と同じ拡張子アイコンを表示する。
- Seti に専用アイコンがない Unity 固有拡張子（`.unity`, `.prefab`, `.mat`, `.meta`, `.asset`, `.controller`, `.anim`, `.shader`, `.hlsl`, `.cginc`, `.compute`）のみ既存の軽量 SVG を併用する（`.cs` は Seti 本家の C# アイコンを使う）。
- ファイルツリー・タブバー・クイックオープンから、`A` / `M` / `D` / `R` のステータス文字を削除し、アイコンとファイル名の間隔を詰める（ツリー・タブは `4px`、クイックオープンは `6px`）。
- PR を開いた直後（およびコミット閲覧から PR 全体に戻った直後）は `Overview` タブのみを開き、特定の 1 ファイルのタブを勝手に開かない。

## 先に確かめること

なし

## 壊してはいけないこと

- ダーク／ライト両テーマでアイコンが見やすいこと（Seti JSON の `light` 配色を利用）
- Unity 固有拡張子（`.unity`, `.prefab`, `.mat`, `.meta`, `.asset`, `.shader`）が引き続き識別できること
- タブをすべて閉じると透かし画面が表示されること

## 判断

- `seti.woff` は `src/assets/fonts/seti.woff` に置き、CSS `@font-face` で読み込む。理由: Vite がハッシュ付きアセットとして確実にバンドルし、GitHub Pages サブパスでも Vercel でも 404 にならないため。
- `.ts` / `.cs` / `.json` / `.md` 等の定番拡張子は VS Code と同じく `vs-seti-icon-theme.json` の `languageIds` から解決する。
- `A` / `M` / `D` / `R` 文字は全 UI（ツリー・タブ・クイックオープン）から削除する。理由: 差分統計（`+N -M`）で変更量が分かるうえ、アイコンとファイル名の間が空いてスキャンしにくくなるため。

## 仮決め

- 【見える】Seti アイコンのフォントサイズは指定 `size` の `1.45` 倍（VS Code 本家の `150%` 相当）とし、アイコン〜ファイル名の隙間はツリー・タブで `4px`、クイックオープンで `6px` に詰める。変え方: `src/components/FileIcon.tsx` と `src/styles/workbench.css`。
- 【見える】PR を開いた直後のエディタタブは `Overview` のみとし、ファイルタブはユーザーがファイルを選択したときだけ開く。変え方: `src/App.tsx`。

## 確かめていないこと

なし

## 別の AI のレビュー

`research` サブエージェントによる独立レビュー（Major 2 / Minor 7）を受け、以下を修正・記録済み。

- **[Major] Seti 本家色の低コントラストアイコン** → Dark+ で沈みやすい `_npm`（`#7b939f`）・`_git`（`#f14e32`）と、Light+ の `_default_light`（`#6e7781`）・`_json_light` / `_javascript_light`（`#8a6f00`）・`_lock_light`（`#4f7a24`）を補正。
- **[Major] `A`/`M`/`D`/`R` 削除後の変更種別補助** → 視覚表示は要望どおり出さず、`FileTreeSidebar` の行 `title` に `(${file.status})` を付与してホバー時の確認手段を保持。
- **[Minor] `in` 演算子による `Object.prototype` キー衝突** → `hasKey`（`Object.hasOwn`）へ置換し、`constructor` / `toString` のテストを追加。
- **[Minor] タブ全閉じテストのパス網羅** → ファイルタブを開いた後に `Overview` とファイルタブの両方を閉じて透かしが出る経路を検証。
- 見送った Minor: `vs-seti-icon-theme.json` の未使用メタキー削除（公式ファイルをそのまま保つため）、コミット閲覧時の自動タブ開閉は現状のまま維持。

