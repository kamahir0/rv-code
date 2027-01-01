# overview-review-box-and-commit-timeline

## お願いの原文

> - 結局overview画面からaprooveする手段がなくなってしまった？。githubと同じような部品でaprooveできるようにしてほしい
> - コミット一覧は、視覚的に時系列がわかるデザインを入れたい。矢印とか
> あとrequirementは更新すべき？

## 解釈

- Overview のマージステータスボックスを GitHub 本家のレビュー＋マージボックスと同じ 3 段構成（①レビュー状態＋`レビュー / Approve` ボタン、②CI チェック状態、③コンフリクト／Draft 状態＋`Merge` ボタン）にする。
- 独立した常設 `Approve` ボタンではなく、GitHub と同じレビュー行の操作ボタンとして `ReviewSubmitModal` を開き、その中で `Approve` / `Comment` / `Request changes` を選んで送信できるようにする（デモモードでは `APPROVE` / `REQUEST_CHANGES` 送信後に `reviewDecision` を即時更新し、ステータス行が `Approved` / `Changes requested` へ切り替わる）。
- コミット一覧を時系列タイムライン化し、見出しに `古い順 → 最新`、各コミット間に縦線＋下向き矢印 SVG、各行にノード（最新コミットは強調＋`HEAD` バッジ）・メッセージ・著者・日時・7 桁 SHA を表示する。
- `REQUIREMENTS.md` は人間の了承なしに変更しないため、今回は触らず最終報告で更新案を提示する。

## 先に確かめること

なし

## 壊してはいけないこと

- `TitleBar` に独立した `Approve` / `Merge` ボタンを復活させず、`TitleBar` 36px を維持すること
- Draft / コンフリクト時に `Merge` ボタンが無効のまま維持されること
- コミット行クリックでコミット差分閲覧へ遷移できること

## 判断

- GitHub のマージボックスに合わせ、1 段目のレビュー行に `レビュー / Approve` ボタンを配置する。
- タイムラインは `古い順`（上から下へ `↓` 矢印で最新 `HEAD` へ向かう流れ）とする。理由: GitHub API の `pulls/{number}/commits` が返す標準順（古い→最新）と一致し、開発の流れをそのまま追えるため。

## 仮決め

- 【見える】Overview の 3 段ステータスボックスのレビュー操作ボタン文言は `レビュー / Approve` とし、未取得時は `レビュー未送信` と表示する。変え方: `src/components/PrOverview.tsx`。
- 【見える】コミット一覧は上から古い順 → 下が最新（`HEAD` バッジ付き）で、コミット間に下向き矢印（SVG）を表示する。変え方: `src/components/PrOverview.tsx` と `src/styles/workbench.css`。

## 確かめていないこと

なし

## 別の AI のレビュー

`research` サブエージェントによる独立レビュー（Critical 1 / Major 2 / Minor 7）を受け、以下を修正・記録済み。

- **[Critical] 実 GitHub モードで `reviewDecision` が常に `null` のまま** → `fetchPullRequestViewedStates` の GraphQL クエリに `reviewDecision` を追加して追加リクエスト無しで取得・反映し、`submitPullRequestReview` 成功時にも即更新するよう修正。
- **[Major] コミット 51 件超 PR で古い 50 件目に `HEAD` バッジが誤表示される** → `pr.headSha ? c.sha === pr.headSha : idx === pr.commits.length - 1` へ修正。
- **[Minor] 未送信時の警告アイコン・1 件時の「古い順 → 最新」・`<time>` 要素・フル日時ツールチップ・タッチ時 `.dc-merge-row-btn` 高さ（36px）・選択中 `HEAD` バッジ背景透明化** → すべて修正済み。
- 見送った点: `TitleBar`「レビュー送信」と Overview「レビュー / Approve」の文言完全統一・旧 `.dc-commit-list` CSS 削除は別変更で必要に応じ整理。

