## ADDED Requirements

### Requirement: Changed Files のファイル名検索

アプリは現在の PR の変更ファイルを、入力したファイル名やパスの部分一致で即時検索し、既存の絞り込み条件と組み合わせ、検索結果の件数と対象ファイルを MUST 表示する。検索欄はパスも対象であることを明示する。（要件: C1, C2, C6）

#### Scenario: フォルダの開閉状態によらず検索結果を表示する
- **WHEN** 変更ファイルのフォルダを閉じて、検索欄にファイル名の一部を入力する
- **THEN** 一致するファイルと結果件数が表示され、入力を消すと元のフォルダの開閉状態へ戻る
- **検証**: 自動 shows file search results regardless of collapsed folders
