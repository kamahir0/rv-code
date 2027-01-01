## ADDED Requirements

### Requirement: タブバーの折り返し設定・折り返しトグル集約・アクティブタブ自動スクロール

アプリはタブ行（`EditorTabBar`）からコードの「折り返し」トグルを除いて設定モーダルの「行の折り返し (Wrap)」へ一本化し、タブを開いた・切り替えた際にアクティブタブをビューポート内へ自動スクロールしなければならない（MUST）。さらに設定モーダルでタブ行の「1 行で横スクロール / 複数行で折り返す（`wrapTabs`）」を切り替え・永続化できなければならない（MUST）。（要件: C2, C3）

#### Scenario: アクティブタブをビューポート内へスクロールし、複数行タブ設定を切り替えられる
- **WHEN** ファイルタブを開き、設定モーダルで「タブを複数行で折り返す」を ON にする
- **THEN** タブバーに「折り返し」トグルはなく、アクティブタブの `scrollIntoView` が `{ block: 'nearest', inline: 'nearest' }` で呼ばれ、`.dc-tabbar` に `is-wrapped` クラスが付与され `localStorage` に `wrapTabs: true` が保存される
- **検証**: 自動 scrolls active tab into view and toggles wrapped tabs setting
