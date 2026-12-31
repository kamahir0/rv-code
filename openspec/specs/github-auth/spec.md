# github-auth Specification

## Purpose

GitHub アカウントでのログイン（OAuth Web Flow、Device Flow、Personal Access Token）および初回体験用のデモモードを安全に提供し、トークンや認証状態を適切に保護・管理する。

## Requirements

### Requirement: GitHub 認証方式の提供とトークン検証

アプリは GitHub Personal Access Token（PAT）による直接ログイン、Node サーバー経由の OAuth Web Flow および Device Flow、ならびに認証不要のデモモードを MUST 提供する。（要件: C5）

#### Scenario: 有効な PAT でログインする
- **WHEN** ユーザーが有効な GitHub PAT を入力してログインを実行する
- **THEN** Authorization Bearer ヘッダー付きでユーザー情報を取得し、認証済みセッションを保存して PR 一覧へ遷移する
- **検証**: 自動 authenticates with bearer token and loads current user

#### Scenario: 無効な PAT やレート制限時に分かりやすいエラーを返す
- **WHEN** GitHub API が 401 または 403 レート制限応答を返す
- **THEN** 認証エラーまたはリセット時刻付きのレート制限エラーとして分類し、再入力や再試行ができる
- **検証**: 自動 classifies 401 and rate limit responses clearly

#### Scenario: OAuth コールバックの CSRF state を検証する
- **WHEN** `/api/auth/github/callback` が Cookie の `state` と一致しないクエリ `state` を受け取る
- **THEN** トークン交換を行わず 400 エラーを返し、セッションを発行しない
- **検証**: 自動 rejects oauth callback when state cookie mismatches

#### Scenario: OAuth ログイン開始で安全な state Cookie と認可 URL を生成する
- **WHEN** クライアントが `/api/auth/github/login` にアクセスする
- **THEN** ランダムな `state` を HttpOnly Cookie に設定し、`github.com/login/oauth/authorize` へリダイレクトする
- **検証**: 自動 redirects to github authorize with state cookie

#### Scenario: デモモードでログインせずに PR レビュー画面を開く
- **WHEN** ユーザーが Welcome 画面の「デモ PR で試す」を選択する
- **THEN** サンプルの AI 作成 PR 3 件を読み込み、全レビュー機能を即座に利用できる
- **検証**: 自動 opens demo workspace with sample pull requests

#### Scenario: 実 GitHub OAuth App を使ったログイン往復
- **WHEN** 環境変数に実 OAuth App の認証情報を設定してサーバーを起動し、実アカウントでログインからログアウトまで行う
- **THEN** セッション確立・PR 取得・ログアウトが完了する
- **検証**: 手動 M2

### Requirement: ログアウト時の認証情報と非公開データの消去

ログアウト操作時には、保持中のトークンとキャッシュされた認証情報を MUST 確実に消去する。（要件: C5）

#### Scenario: ログアウトで保存済みセッションが削除される
- **WHEN** ログアウトを実行する
- **THEN** 保存済み認証セッションとオフライン PR キャッシュが消去され、Welcome 画面に戻る
- **検証**: 自動 clears session and cached prs on logout
