## ADDED Requirements

### Requirement: Overview からの Draft / Ready for review 切替

PR 概要のマージボックスは、Draft 状態の Open PR に `Ready for review` ボタンを、非 Draft の Open PR に確認付きの `Convert to draft` ボタンを MUST 備え、GitHub GraphQL API（`markPullRequestReadyForReview` / `convertPullRequestToDraft`）で状態を切り替える。（要件: C6）

#### Scenario: Draft PR を Ready for review にし再び Convert to draft できる
- **WHEN** Draft PR の Overview で `Ready for review` を押し、その後 `Convert to draft` → `Draft に変換` を押す
- **THEN** Draft 解除で `Merge` ボタンが表示され、`Convert to draft` で再び `Ready for review` 表示に戻る
- **検証**: 自動 displays stacked PR map, navigates layers, and toggles Draft/Ready state

#### Scenario: GraphQL Mutation で Draft 状態を切り替えられる
- **WHEN** `setPullRequestDraftState` を `draft: false` / `draft: true` で呼び出す
- **THEN** それぞれ `markPullRequestReadyForReview` / `convertPullRequestToDraft` を送信する
- **検証**: 自動 toggles pull request draft state via graphql mutations

### Requirement: Stacked PRs の検出・Stack Map 表示・層移動

同一リポジトリ内で `baseRef` ↔ `headRef` が連鎖する 2 件以上の Pull Request を Stacked PRs として検出し、Overview に Stack Map（`Stack X/Y`・現在層ハイライト・クリック移動・`↑ 前`/`↓ 次`）を、PR 一覧にスタック位置バッジを、`Shift+J`/`Shift+K` で次/前の PR への移動を MUST 提供する。単独 PR では Stack Map を表示しない。（要件: C3, C6）

#### Scenario: 3 層スタックの解決と循環参照の安全な処理ができる
- **WHEN** `main ← #1 ← #2 ← #3` の PR 群と単独 PR を `resolvePrStack` に渡す
- **THEN** `#2` では `baseBranch: main`, `total: 3`, `currentIndex: 1`, `prevPr: #1`, `nextPr: #3` を返し、単独 PR では `null` を返す
- **検証**: 自動 resolves a 3-PR stack chain and prev/next navigation links

#### Scenario: 循環参照を安全に処理しサイドバー位置バッジを計算できる
- **WHEN** 循環するブランチ参照を含む PR 群と単独 PR を `resolvePrStack` / `computeStackPositions` に渡す
- **THEN** 無限ループせずスタック位置を返し、単独 PR にはバッジを付けない
- **検証**: 自動 handles cyclic branch references safely and computes sidebar positions
