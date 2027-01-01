## ADDED Requirements

### Requirement: RVCodeのアプリアイコン

PWAの通常アイコンとマスカブルアイコン、ブラウザのファビコン、アプリ内のブランドマークにはユーザー提供の吹き出しと追加・削除行の意匠を MUST 使用する。

#### Scenario: マニフェストとオフラインシェルに必要なアイコンを含む
- **WHEN** マニフェストと Service Worker のシェルキャッシュ対象を確認する
- **THEN** 192px・512pxの通常アイコン、512pxのマスカブルアイコン、180pxのApple touch icon、SVGファビコンが適切な相対パスで参照またはキャッシュされ、新しいシェルのインストールでは HTTP キャッシュから再利用せず再取得する
- **検証**: 自動 declares and caches the branded app icons with separate maskable artwork
