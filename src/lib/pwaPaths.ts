/**
 * GitHub Pages 等の静的ホスティング上では Node OAuth プロキシが存在しないため
 * 初回ロード時の /api/auth/config への 404 プローブを抑止する。
 * 経緯: support-github-pages-pwa / テスト: skips oauth server probe on static github pages host
 */
export function shouldProbeAuthServer(hostname: string): boolean {
  return !hostname.toLowerCase().endsWith('.github.io');
}
