## ADDED Requirements

### Requirement: 移動中ナビの境界無効化とドロワースワイプ操作

移動中ナビバーは移動先のないハンクボタンを無効化し、全ファイル確認済み時の主ボタンをレビュー送信へ MUST 切り替える。（要件: C2, C4）

#### Scenario: ハンクが 1 件のファイルでは前後ハンクボタンを無効化し、全件確認済み後はレビュー送信へ切り替わる
- **WHEN** ハンクが 1 件のみのファイルを表示し、すべてのファイルを確認済みにして末尾ファイルにいる
- **THEN** `前のハンクへ` と `次のハンクへ` が無効化され、主ボタンが `レビュー送信へ` に切り替わってレビュー送信モーダルを開く
- **検証**: 自動 disables hunk buttons when only one hunk exists and switches final cta to submit review
