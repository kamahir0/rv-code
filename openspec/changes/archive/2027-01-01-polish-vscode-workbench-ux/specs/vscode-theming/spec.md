## ADDED Requirements

### Requirement: Visual Studio 2019 Dark テーマの収録

アプリは VS Code 公式内蔵 17 テーマに加えて `Visual Studio 2019 Dark`（`vs-2019-dark`、合計 18 builtin / 77 total）を内蔵カタログへ MUST 収録する。（要件: C8）

#### Scenario: Visual Studio 2019 Dark の特徴的なトークン配色を持つ
- **WHEN** `vs-2019-dark` をロードする
- **THEN** 名前空間・識別子 `#DCDCDC`、制御キーワード `#D8A0DF`、クラス `#4EC9B0`、構造体 `#86C691`、インターフェース/Enum `#B8D7A3`、メソッド `#DCDCAA`、文字列 `#D69D85`、コメント `#57A64A` が定義されている
- **検証**: 自動 provides visual studio 2019 dark token palette
