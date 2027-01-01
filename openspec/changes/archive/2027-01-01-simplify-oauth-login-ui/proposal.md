# Welcome / ログイン画面の段階的開示による整理

## お願いの原文

> 今想定してるui/uxは、既存uiは見直さずに増築？
>
> 1

## 解釈

- 既存 `AuthPanel` が OAuth Web Flow・Device Flow・PAT 入力フォーム・PAT 作成リンク 2 本を縦にすべて並べる「増築」構成になっていたため、認証サーバーの対応状況に応じて主操作 1 つへ整理し直す。
- OAuth 有効環境（Vercel / セルフホスト）では「GitHub でログイン」のみを主導線として出し、Device Flow や PAT フォームは折りたたみ（「その他のログイン方法」）へ収める。
- 静的環境（GitHub Pages 等）では PAT フォームを折りたたみなしで即座に表示し、従来どおり最小手数でログインできることを維持する。
- 非 GitHub Pages 環境で `/api/auth/config` の応答待ちの間に PAT フォームが一瞬見えるフラッシュを防ぐ。
- 検証・独立レビュー・アーカイブ完了後に `origin/main` へ push し、先行コミット `49664ce`（Vercel OAuth 暗号化 Cookie 対応）とあわせて公開する。

## 判断

- **非対称 2 カラム構成（主パネル `.dc-welcome-primary` ＋ 補助カラム `.dc-welcome-aside`）へ変更する**（不採用: 同サイズの枠付きカード 2 枚並び）:
  - 理由: `DESIGN.md` の Operate + Read 方針および `craft-floor.md` に沿い、ログインを明確な主役にし、「すぐに試す」「表示テーマ」を落ち着いた補助導線として整理するため。
- **画面内の主 CTA（`.dc-btn-primary`）を 1 つに絞り、「デモ PR で試す」をセカンダリ（`.dc-btn-secondary`）へ下げる**:
  - 理由: 以前は「GitHub OAuth でログイン」と「デモ PR で試す」が両方プライマリ青ボタンで視線が割れていたため。
- **サーバー機能別の段階的開示を採用する**:
  - `oauthWebEnabled: true`: 主ボタン「GitHub でログイン」（パスキー・2 段階認証対応の案内を下に配置）、Device Flow と PAT フォームは折りたたみ内へ集約（Device Flow 進行中またはエラー発生時は自動展開）。
  - `oauthWebEnabled: false && deviceFlowEnabled: true`: デバイスコードログインを主ボタンとし、PAT フォームは折りたたみ内へ集約。
  - 両方 `false`（GitHub Pages / 静的配信）: PAT フォームを直接表示（`PAT でログイン` が主ボタン）。
- **ボタン文言を「GitHub OAuth でログイン」から「GitHub でログイン」へ簡素化する**:
  - 理由: 初見の利用者に OAuth というプロトコル名を押し付けず、直下の補足文でパスキー・2 段階認証対応を伝える方が分かりやすいため。
- **非 GitHub Pages ホストの初回 `/api/auth/config` プローブ中（最大 2.5 秒・オフライン時はスキップ）はスケルトンを表示する**:
  - 理由: Vercel 環境で応答到着前に PAT フォームが一瞬表示されてレイアウトが跳ねるのを防ぐため。応答失敗・タイムアウト・オフライン時は即座に PAT フォームへフォールバックする。

## 仮決め

- 【見える】OAuth 有効時の主ボタン文言を「GitHub でログイン」とし、PAT・Device Flow は折りたたみ「その他のログイン方法（PAT / デバイスコード）」内に収める。変え方: `src/components/AuthPanel.tsx` を編集する。
- 【見える】Welcome 画面の主 CTA は GitHub ログイン 1 つに絞り、「デモ PR で試す」はセカンダリボタンとする。変え方: `src/components/AuthPanel.tsx` を編集する。
- 【見える】非 GitHub Pages 環境で `/api/auth/config` 応答待ちの間（最大 2.5 秒）は PAT フォームのフラッシュを防ぐためログイン枠内にスケルトンを表示し、応答なし・エラー・オフライン時は PAT フォームへフォールバックする。変え方: `src/App.tsx`, `src/components/AuthPanel.tsx` を編集する。

## 壊してはいけないこと

- 静的環境（GitHub Pages 等）では折りたたみなしで即座に PAT 入力・送信できること。
- OAuth 有効環境でも「その他のログイン方法」を開けば PAT / Device Flow が利用できること。
- `/api/auth/config` 応答前に PAT フォームが一瞬表示されるフラッシュが起きないこと。
- 既存のデモ起動・テーマ切替・OAuth コールバックエラー表示・Device Flow 進行表示が維持されること。

## 先に確かめること

なし

## 別の AI のレビュー

独立コード・仕様・初見 UX レビュー（`research` サブエージェント）の指摘と対応:

1. **[High] 未ログイン時に狭幅画面でドロワー背景だけが画面を覆うトラップ**（`src/App.tsx`）→ `sidebarOpen && isDrawer && session` に条件を絞り、`handleSelectSidebarTab` / サイドバートグル / `Ctrl+B` も未ログイン時に案内トーストを出す／抑止するよう修正。回帰テスト `does not render drawer backdrop while signed out on narrow viewport` を追加。
2. **[Medium] `deviceError` 発生後に「その他のログイン方法」を閉じられなくなる**（`src/components/AuthPanel.tsx`）→ 強制 OR 判定を廃止し、`useEffect` で自動展開しつつ手動で閉じられる（閉じる際に `deviceError` をクリアする）構成へ修正。回帰テスト `auto-expands disclosure on device error and allows manual collapse` を追加。
3. **[Medium] `?auth=ok` コールバック直後にログインボタンが一瞬表示される・フォールバック経路テスト不足**（`src/App.tsx`, `tests/app.test.tsx`）→ `authCallbackPending` 状態を追加して `/api/auth/session` 完了までスケルトンを維持し、`/api/auth/config` 失敗時の PAT フォールバックテスト `falls back to pat form when auth config fetch fails` を追加。
4. **[Medium] Dark+ の補助文言コントラスト不足と Light+ 無効化ボタンの視認性低下**（`src/styles/tokens.css`, `src/styles/workbench.css`）→ `--vsc-input-placeholder` を `#a8a8a8` へ調整、`.dc-welcome-theme-count` を `color-mix` ベースへ改善、`button.dc-btn-primary:disabled` を明瞭な無効配色へ変更。
5. **[Low] `GitHub でログイン` ボタンの PR アイコン・専門用語・44px 未満タップ領域・`<a>` CTA の押下フィードバック・モバイル折り返しと下端切れ**（`src/components/Icons.tsx`, `src/components/AuthPanel.tsx`, `src/styles/workbench.css`）→ `IconGitHub` に置換、Fine-grained PAT 推奨や Device Flow 用途・平易なテーマ説明へ整理、折りたたみ/入力/リンクを 44px 化、`.dc-welcome-cta:active` と `word-break: auto-phrase` とモバイル余白調整を適用し、再撮影で `393×851` も切れなしを確認。
6. **[Nit] 折りたたみマークアップの重複とスケルトン高さ差** → `renderAltDisclosure` に統合し、`.dc-auth-loading` の `min-height` を `120px` に調整。
7. **[スコープ外・既存事項]** 未ログイン時のシェル側テーマ切替ボタン重複（TitleBar / ActivityBar / StatusBar）と一部英語ラベル（`Not Signed In` / モバイルボトムナビ）の統一は、アプリ全体 UI 見直し時に扱うものとして本変更では触らない。

## 確かめていないこと

- **M4 Vercel 本番デプロイでの GitHub OAuth（パスキー / 2FA）ログイン往復**: まだ Vercel プロジェクト連携・環境変数設定・実デプロイ前のため未確認。実デプロイ時に OAuth ログイン開始から認可戻り・`?auth=ok` セッション復元・PR 閲覧・ログアウトを確認する必要がある。
- **Xiaomi Pad 7 実機ブラウザ / WebAPK での表示・タッチ感**: 隔離ヘッドレス Chrome（`1280×854`・`854×1280`・`393×851`）では表示・折り返し・コントラスト・エラー 0 件を確認済みだが、実機のフォントレンダリングや `word-break: auto-phrase` 効き具合は M1 / M3 / M4 で確認する。
- **`REQUIREMENTS.md` 変更なし**。

## Capabilities

### Modified Capabilities

- `github-auth`: 認証環境に応じたログイン UI の段階的開示および M4 のボタン文言更新
