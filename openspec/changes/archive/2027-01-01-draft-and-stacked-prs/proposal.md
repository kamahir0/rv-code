# Change: Draft PR 切替（Ready for review / Convert to draft）と Stacked PRs 対応

## お願いの原文
・draftPRには対応してる？レビューreadyとか、convert to draftとかできる？
・比較的新しい機能だけど、stackedPRには対応してる？
両方いい感じのuiで実装して

## 解釈
- Draft PR に対して Overview から `Ready for review`（レビュー準備完了）へ切り替え、Open PR に対しては確認付きで `Convert to draft` へ切り替えられるようにする。
- 同一リポジトリ内で `baseRef` ↔ `headRef` が連鎖している Stacked PRs を自動検出し、Overview に Stack Map（階層表示・現在位置ハイライト・`↑ 前`/`↓ 次` ジャンプ）、PR 一覧に `Stack 1/2` バッジ、キーボードショートカット `Shift+J`/`Shift+K` による前後移動を提供する。

## 判断
- Draft / Ready 切替は GitHub GraphQL API（`markPullRequestReadyForReview` / `convertPullRequestToDraft`）を使用し、デモモードではローカル状態で同期する。
- Overview のマージボックスは Draft 時に `Merge` の代わりに主ボタンとして `Ready for review` を置き、Open 時の `Convert to draft` は Review 行に控えめに配置してボタン過密を防ぐ。
- Stacked PRs の検出は `baseRef` ↔ `headRef` の依存チェーン解決で行い、GitHub ネイティブスタックと `gh-stack`・Graphite 等の手動スタックの両方に対応する。通常 PR（単独）では Stack Map を表示せずノイズを増やさない。

## 仮決め
- スタック表示は 2 件以上の依存チェーンがある場合のみ表示し、分岐がある場合は PR 番号昇順で決定的に並べる。

## 先に確かめること
- なし（GitHub GraphQL Mutation 仕様および Stacked PRs のブランチ連鎖仕様を確認済み）。

## 壊してはいけないこと
- 既存の単独 PR の Overview・マージ・クローズ・コミット差分閲覧・タブ操作・キーボードショートカットを壊さない。

## 別の AI のレビュー
- 独立レビュー（`research` サブエージェント）で 6 点指摘を受領しすべて修正済み:
  1. フォーク PR（`headRef === baseRef`）が無関係な PR 群を誤って 1 つのスタックに結合するバグを除外処理で修正し、テストを追加。
  2. `prNodeId` を PR 識別子付き（`prNodeEntry`）に変更し、Draft 切替中の PR 移動による ID 上書きレースを防止。
  3. `handleMergePr` でも `prs` / `repoPrsByKey` を同期し、デモ PR の移動時にも変更済み `state`/`draft` を保持するよう修正。
  4. `setPullRequestDraftState` の 403 権限エラー変換を `err.status === 403` に限定し、429 レート制限エラーの誤変換を防止。
  5. PR 一覧の `Stack X/Y` バッジに `flex-shrink: 0` / `white-space: nowrap` と選択行の高コントラスト色を追加。
  6. `↑ 前`/`↓ 次` ボタンに `aria-label` を追加し、`Shift+J`/`Shift+K` を CapsLock 時でも動作するよう `e.key.toLowerCase()` で判定。

## 確かめていないこと
- 実 GitHub リポジトリに対する `markPullRequestReadyForReview` / `convertPullRequestToDraft` の本番ネットワーク呼び出し（GraphQL モックテストとデモ PR で検証済み）。
