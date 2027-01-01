## ADDED Requirements

### Requirement: 新規・削除ファイルの全幅表示に余計な説明を出さない

新規・削除ファイルの全幅差分はその表示方式を示す説明ラベルなしで MUST 描画する。（要件: C3）

#### Scenario: 新規ファイルの全幅表示
- **WHEN** 新規追加ファイルを開く
- **THEN** 全幅単一ペインで表示し、「新規・全幅」「削除・全幅」の説明ラベルは表示しない
- **検証**: 自動 renders added file in full width single pane even in split mode
