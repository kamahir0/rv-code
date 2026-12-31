# DiffCode: VS Code 互換 PR レビュー専用アプリの初期実装

## お願いの原文

> 「prレビュー専用アプリ」を作って。
>
> https://github.com/kamahir0/onegai-driven-development 
>
> これを使って開発する。ゆえに、以下に示す要件を解釈して、仕様は取り敢えずいい感じに自分で考えて、一旦アプリを完成させるまで自律的に自走して。
>
> 1. 目的・利用シーン
> • AIに作らせたコードのレビューを主目的にしていること
> • 出先（移動中や外出先）で快適に使えること
> • PCの大画面で使う VS Codeのレビュー機能を基準として、それにできるだけ近い見やすさ・読みやすさを得られること
> 2. 対象環境・形式
> •取り敢えずのメインターゲットはXiaomi Pad 7（Androidタブレット）で見やすいこと
> • 機種変とかもあり得るし、大抵のandroidデバイスには対応していた方がよくはある
> 3. 機能・見た目の要件
> • GitHubログインができること
> • Pull Request（PR）を閲覧できること
> • シンタックスハイライトがある程度は入ること
> • VS Codeにあるテーマを網羅して使えること
> • とくに Dark+ のようなVS標準系の馴染みのある配色をそのまま再現して読めること

## 解釈

- **C1（AI 作成コードのレビュー）**: AI エージェントが生成する PR は変更ファイル数やボイラープレートが多く、ロックファイル・テスト削除・型回避（`as any` / `@ts-ignore` など）・依存関係変更を見落としやすい。外部 LLM に依存せず差分テキストから決定的にリスクを抽出・分類する解析と、ファイル別 Viewed 管理・ハンク移動でレビュー効率を最大化する。
- **C2（移動中・外出先）**: タッチ操作しやすい大きめのタップ領域（44px 目安）、親指で届きやすいナビゲーション（Prev/Next Hunk、Viewed & Next）、閲覧済み PR のオフラインキャッシュ、モバイル回線でも軽快な遅延ロードを備える。
- **C3（VS Code レビュー基準）**: Activity Bar / Sidebar / Editor Tab Bar / Diff Editor（Side-by-Side と Unified の切替、行内ワード差分、折り返し切替、空白無視、コンテキスト展開）/ Status Bar から成る本家 VS Code ワークベンチ構成を再現する。
- **C4（Xiaomi Pad 7 + 一般 Android 対応）**: 開発機に Android SDK/Gradle/Flutter が無いため、ホーム画面追加（WebAPK スタンドアロン）可能な PWA として構築する。Xiaomi Pad 7（11.2 インチ 3:2、横向き `>=1024px` は Side-by-Side ワークベンチ、縦向き `700-1023px` はドロワー + Unified）と一般 Android スマホ（`<700px` はボトムナビ + Unified）の両方で快適に読めるようにする。
- **C5（GitHub ログイン）**: Node サーバー併設時は GitHub OAuth Web Flow および Device Flow（CSRF `state` 検証付き、CORS 回避プロキシ経由）を利用でき、静的環境や手軽な利用向けに Personal Access Token（PAT）ログインもクライアント直結で備える。さらに認証設定前でも即体験できるデモモードを用意する。
- **C6（PR 閲覧）**: URL / `owner/repo#num` によるクイックオープン、キュー別検索（Review Requested / Authored / Involved / Repos）、PR 概要・CI チェック・コミット・会話コメント・インラインスレッド閲覧、下書きコメント蓄積とレビュー送信を備える。
- **C7（シンタックスハイライト）**: Shiki v4（TextMate 文法）を採用し、主要言語を遅延ロードして差分ブロック単位（旧側・新側それぞれ複数行状態を維持）で正確にハイライトする。
- **C8（VS Code テーマ網羅 + Dark+ 忠実再現）**: VS Code 標準内蔵 17 テーマ（`microsoft/vscode` から取得・`include` 解決したもの + Shiki 内蔵）に加え、Shiki 同梱の 59 テーマ（計 76 テーマ）とカスタム VS Code テーマ JSON/JSONC インポートに対応する。初期テーマは `Dark+` とし、Shiki の `dark-plus.json` が持たないワークベンチ chrome 色（サイドバー `#252526`・アクティビティバー `#333333`・ステータスバー `#007ACC` など）も VS Code 既定値で忠実に補完する。

## 判断

- **PWA + 軽量 Node OAuth/静的サーバーを採用**（不採用: Kotlin/Jetpack Compose ネイティブ APK、Flutter）:
  - 理由: この環境に Android SDK/Gradle/Flutter が入っていない一方、Node/Vite/Chrome は揃っており、PWA なら Xiaomi Pad 7 でも機種変後の任意 Android でも同じ体験でインストールできる。将来 Capacitor/TWA で包む場合も UI コードをそのまま流用できる。
- **Shiki v4 + VS Code 標準 17 テーマ + Shiki 同梱 59 テーマ + カスタム JSONC インポートを採用**（不採用: Prism.js、Highlight.js）:
  - 理由: 本家 VS Code と同じ TextMate 文法とテーマスキーマをそのまま扱えるため、`Dark+` や `Light+`、`Dark Modern` などの忠実な再現が可能。
- **差分テキストから旧側・新側ごとに連続ソースを再構成して Shiki でトークン化**（不採用: 行単位ハイライト）:
  - 理由: 複数行コメントやテンプレートリテラル、Python docstring の色が崩れないようにするため。
- **決定的なローカル AI リスク解析を採用**（不採用: 外部 LLM API 呼び出し）:
  - 理由: API キー設定・課金・移動中の通信遅延や失敗を避け、どの PR でも即座にロックファイル・テスト削除・型回避などを可視化できるため。
- **GitHub OAuth Web/Device Flow プロキシ + PAT 直結 + デモモードの 3 導線を採用**（不採用: PAT のみ、または外部クラウド認証サービス）:
  - 理由: `github.com/login/device/code` は CORS 非対応のため Node プロキシが必須でありつつ、`api.github.com` は `ACAO: *` のため PAT ならサーバー無しでも動作する。デモモードにより初回起動や検証でも全機能をすぐ試せる。

## 仮決め

- 【見える】アプリ名は `DiffCode`（副題: PR Reviewer）とする。変え方: `index.html`、`public/manifest.webmanifest`、`src/components/TitleBar.tsx` を編集する。
- 【見える】初期テーマは VS Code 標準の `Dark+` とし、ライト側は `Light+` をクイック切替ペアの初期値にする。変え方: `src/lib/themeCatalog.ts` の `DEFAULT_THEME_ID` / `DEFAULT_LIGHT_THEME_ID` を変更する。
- 【見える】配布形式はインストール可能な Web アプリ / PWA（Android Chrome のホーム画面追加でスタンドアロン起動）とする。ネイティブ APK が必要な場合は後から Capacitor/TWA 化する。
- 【見える】初回画面は VS Code の Welcome タブ風の認証画面とし、GitHub OAuth（設定時）・Device Flow（設定時）・PAT ログインに加えて「デモ PR で試す」ボタンで 3 本のサンプル PR を即座に閲覧できるようにする。
- 【見える】AI コードレビュー向けリスク検知ルールは、生成物/ロックファイル分類、大規模差分（変更 200 行以上）、テスト削除/変更、型・Lint 回避（`as any`, `@ts-ignore`, `@ts-expect-error`, `eslint-disable`, `# type: ignore`, `#[allow(`, `TODO`, `FIXME`）、依存ファイル変更、機密・CI 設定変更とする。変え方: `src/lib/aiRiskAnalyzer.ts` を編集する。
- 【見える】レスポンシブ境界は、横向きタブレット/PC（`>=1024px`: Side-by-Side 既定 + 固定サイドバー）、縦向きタブレット（`700-1023px`: Unified 既定 + ドロワーサイドバー）、スマホ（`<700px`: Unified 既定 + ボトムナビ）とする。変え方: `src/hooks/useViewport.ts` と `src/styles/workbench.css` を変更する。
- 【見える】GitHub OAuth Web Flow のスコープは `repo read:user` とする（プライベートリポジトリの PR 閲覧・レビュー対応のため）。変え方: `server/oauth.mjs` を変更する。

## 壊してはいけないこと

- `Dark+` / `Light+` などワークベンチ chrome 色を省略する Shiki テーマでも、`workbenchColors.ts` が VS Code 本家既定のサイドバー・アクティビティバー・ステータスバー配色を補完すること。
- 差分ハイライトは行単位ではなく旧側/新側の連続ソースで Shiki トークン化し、複数行コメントや文字列の状態を保つこと。
- Side-by-Side 差分の連続した削除/追加ブロックは 1 対 1 でペアリングし、片側が余る場合は `spacer` 行で揃えて行番号のズレを起こさないこと。
- カスタムテーマの JSONC コメント除去で、文字列値の中の `//`（`https://...` など）を消さないこと。
- OAuth コールバックは CSRF `state` Cookie を必ず照合し、トークンを URL クエリや履歴に残さないこと。
- AI リスク解析でテストファイルの削除行やロックファイル分類が欠落しないこと。
- `workflow.config.json` の `breakTests` 正規表現は Vitest の `--reporter=verbose -t` 出力に一致させること。テスト名に `'` `"` `` ` `` `$` `\` を含めないこと。

## 先に確かめること

- [x] Shiki v4 + VS Code built-in テーマ JSON 解決が高速に動作し、Dark+ と複数言語をトークン化できる — 結果: 2027-01-01 に `spike/test-shiki-vscode.mjs` で確認。Shiki v4 は 65 テーマ・375 言語を同梱。`microsoft/vscode` の `dark_modern.json`（`include` 継承チェーン解決済み、colors=151 / tokenColors=65）を 797.3ms で取得解決し、`createHighlighter` 23.9ms、500 行 TS × 2 テーマ（`dark-plus` / `dark-modern`）のトークン化を 148.9ms で完了。
- [x] GitHub REST API のブラウザ CORS と Device Flow のプロキシ必要性を実通信で確かめる — 結果: 2027-01-01 に `spike/test-github-cors.mjs` で確認。`api.github.com/zen` は `200` + `ACAO: *`、`/user` preflight は `204` + `ACAO: *`（`Authorization, Content-Type, X-GitHub-Api-Version` 許可）。一方 `github.com/login/device/code` は `404` + `ACAO: null` のため、Node サーバーのプロキシ経由が必須であることを確認。
- [x] Vitest と `npm run break` の連携が失敗出力を検知できる — 結果: 2027-01-01 に実 `vitest run --reporter=verbose` 出力（`task-61.log` と `-t 'renders initial app title'`）で確認。正規表現 `(?:×|FAIL).*?{test}` が `× scaffold smoke > deliberate failure check` に一致し、`npm run verify` と `pre-commit` フックが失敗時に停止することを確認。

## 別の AI のレビュー

### 独立コード・仕様・ODD レビュー（`research` サブエージェント）

1. **[Critical] `Repos` タブでリポジトリ選択後に PR 一覧が上書きされる**（`src/App.tsx`）→ `selectedRepo` 状態を分離し、`refreshPrList` が選択リポジトリの PR を取得するよう修正。
2. **[Major] Split / Unified 両方で `context` 行の `LEFT` 側コメント・コンポーザーが無視される**（`src/components/DiffViewer.tsx`）→ `row.left.lineNumber` のスレッド描画を種別不問化し、Unified の `context` 行でも `LEFT` コメントを描画するよう修正。
3. **[Major] `CommentsSidebar` から `LEFT` コメントへジャンプできない**（`src/App.tsx`, `src/components/DiffViewer.tsx`）→ `side` を伝播し `data-old-line` を追加して対象行へ正確にスクロールするよう修正。
4. **[Major] 修飾キー付きショートカット（`Ctrl+T` 等）とモーダル背後のキー入力を横取りする**（`src/App.tsx`）→ `e.ctrlKey || e.metaKey || e.altKey` と `reviewModalOpen` をガードし、回帰テストを追加。
5. **[Major] `aiRiskAnalyzer` の正規表現優先順位で `DO NOT EDIT` 等を含むソースファイルが `generated` 扱いになる & `auth` 等ソースが `config` 分類される**（`src/lib/aiRiskAnalyzer.ts`）→ グループ化と境界指定で修正し、回帰テストを追加。
6. **[Major] `slack-ochin`（ライトテーマ）が `dark` 誤分類**（`src/lib/themeCatalog.ts`）→ `KNOWN_LIGHT_SHIKI` に追加し、テストで検証。
7. **[Major] テーマピッカーのフォーカス行文字色が `#ffffff` 固定でライト系テーマで判読不能**（`src/styles/workbench.css`, `src/lib/workbenchColors.ts`）→ `--vsc-quick-focus-fg` を自動算出して適用し、テストを追加。
8. **[Minor] デモのコンテキスト展開が空行 1 行になる / `server/index.mjs` と `server/oauth.mjs` のエラー・キャッシュ処理 / 不要 export 群 / 文書件数・サイズ不一致** → `canExpandCurrentFile` 判定・`catch` 追加、サーバーの path 境界（`+ sep`）・`404`/`400`・`/assets/` 限定 immutable・cookie/JSON try-catch・TTL cleanup を実装。未使用コードを削除し、`proposal.md` / `DESIGN.md` を実値（76 テーマ・46px/284px）へ統一。

### ブラインド UX スクリーンショット評価（`research` サブエージェント、9 画面幅 PNG のみ提示）

1. **[Critical] 縦向きタブレット / スマホのリロードで Demo PR が空状態になる** → `session.mode === 'demo'` のリロード時に `DEMO_PRS[0]` を自動復元するよう修正（再撮影 PNG `08`/`09` で Unified 差分＋Dark+ ハイライト確認済み）。
2. **[Critical] `Light+` 選択行の `M` / `+46` / `-12` / `○` が青背景上で判読不能** → `.dc-file-row.is-active` 内の全文字・記号を `--vsc-list-active-fg`（白）へ統一し、リスクドットに白枠を追加（再撮影 PNG `05` で確認済み）。
3. **[Major] Split Diff 右ペインが横にはみ出す & 右下フローティングバーがコード行を遮蔽** → Split を厳密 50%/50% `table-layout: fixed`＋セル内スクロールに変更し、`CommuteNavBar` をコード領域下部の専用ドックバーに変更（再撮影 PNG `03`/`05`/`06` で確認済み）。
4. **[Major] 未確認ファイルに `✓` が表示される / 設定アイコンが太陽と衝突 / Markdown が生表示 / トーストがモーダルに重なる / コメント行番号アンカー欠如** → 未確認を `○` 化、設定を歯車 SVG に変更、安全な Markdown 描画を実装、モーダル開放時にトースト消去、全コメントへ `L{line} ({side})` を表示。
5. **[Major/Minor] タッチ端末でのコメント導線・タップ領域・Demo PR の `GitHub で開く` 非表示・Welcome の空サイドバー非表示・スマホ文言改善・デモ確定ボタン文言明確化** → すべて修正し、再撮影 PNG `01`–`09` で改善を確認済み。
- 見送った軽微指摘: テーマピッカーの半透明化（背後のコードのコントラストを優先）、色覚補助の追加アイコン（リスクドットにツールチップと Overview の文字付きバッジが併用されているため現時点は現状維持）。

## 確かめていないこと

- **M1 Xiaomi Pad 7 実機での視認性とタッチ操作**: この環境に実機がないため、HyperOS + Chrome WebAPK スタンドアロン表示・画面回転・実タッチ操作は未確認。ヘッドレス Chrome（`1280×854` / `854×1280` / `393×851`）では確認済みだが、実機の物理 DPI や指サイズと差がある場合は文字サイズ・タップ領域・ドロワー幅の微調整が要る。
- **M2 実 GitHub OAuth App を設定したログイン往復**: 実 `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` を使った GitHub 認可画面の往復は未確認。モックによる CSRF `state` 検証・リダイレクト生成テストは通過済みだが、本番ホストで動かす際にリダイレクト URI や `Secure` Cookie 設定（リバースプロキシヘッダ）の調整が要る可能性がある。
- **`REQUIREMENTS.md` の文面了承**: 自律進行の指示に従い、最初の発言から起こした文面で進めているため、人間の最終確認は未完了。意図と異なる項目があれば要件・仕様の調整が要る。

## Capabilities

### New Capabilities

- `github-auth`: GitHub OAuth Web/Device Flow プロキシ、PAT ログイン、およびデモモードのセッション管理
- `pr-review-workbench`: PR 検索・一覧、概要・AI リスク要約、Viewed 進捗管理、インラインコメント下書きとレビュー送信
- `vscode-diff-viewer`: Side-by-Side / Unified 差分パース、行内ワード差分、Shiki 複数行トークン化、コンテキスト展開
- `vscode-theming`: VS Code 標準 17 テーマ＋Shiki 同梱 59 テーマ＋カスタム JSONC テーマ取込とワークベンチ配色解決
- `android-tablet-pwa`: Xiaomi Pad 7（3:2）および一般 Android 対応レイアウト、移動中ナビ、キーボード操作、オフライン PWA
