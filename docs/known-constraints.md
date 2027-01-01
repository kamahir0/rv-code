# 既知の制約・試してやらなかったこと

環境・OS・外部 API の仕様など、コード上の `経緯:` コメントだけでは残せない制約をここに記録する。
同じ試行錯誤を繰り返さないよう、該当領域を触る前に確認すること。

## iPhone スタンドアロン PWA（サポート外）
- **結論**: iPhone のホーム画面追加（スタンドアロン PWA）固有のレイアウト調整は行わない（iPhone では Safari 等のブラウザ利用を前提とする）。
- **理由**: iOS 26/27 の `viewport-fit=cover` + `black-translucent` スタンドアロン PWA では、Liquid Glass の上部スクロールエッジブラーがタイトルバーに被るほか、WebView 描画領域自体が画面下端より約 68px 上で切れる（`height: 100%` だと下に黒帯が残り、`height: 100vh` にすると下部ナビが画面外へ押し出されて消える）。

## Android 12+ WebAPK のスプラッシュスクリーン
- **結論**: スプラッシュスクリーンのアイコンだけを背景透過 PNG に分離することはできない。グラデーション背景のアイコンを維持する方針で現状維持とする。
- **理由**: Android 12 以降の OS 標準 SplashScreen API を利用する WebAPK では、`manifest.webmanifest` の `purpose: "any"`（透過 PNG）ではなく `purpose: "maskable"`（`public/icon-maskable-512.png`）がホーム画面アイコンとスプラッシュアイコンで共用される。`maskable` を透過にすると OS が白／黒の台紙を強制描画する。枠を完全に消すにはアイコン背景自体を `background_color` と同一の単色にする必要があり、グラデーションと両立できない。

## GitHub GraphQL Viewed 同期 × Fine-grained PAT / 並列ミューテーション
- **結論**: Viewed 状態の GitHub 同期は 20 件ずつのエイリアス付き単一ミューテーションで直列実行し、401/403 等の権限エラー時はセッション中ローカル保存へフォールバックする（失敗トーストはセッション中 1 回のみ）。
- **理由**: `Promise.all` による並列 `markFileAsViewed` は GitHub GraphQL の Secondary Rate Limit に当たりやすい。また、Fine-grained PAT ではリポジトリ権限があっても `markFileAsViewed` が 403（`Resource not accessible by personal access token`）になる GitHub 側仕様がある（Classic PAT の `repo` スコープまたは OAuth なら同期可能）。
