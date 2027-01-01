import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import vm from 'node:vm';
import { describe, expect, test } from 'vitest';
import { shouldProbeAuthServer } from '../src/lib/pwaPaths';

function evaluateRealSw(swHref: string) {
  const swSource = readFileSync(resolve('public/sw.js'), 'utf8');
  const listeners = new Map<string, (event: unknown) => void>();
  let cachedUrls: string[] = [];
  let cacheModes: RequestCache[] = [];

  const mockSelf = {
    location: new URL(swHref),
    addEventListener(type: string, fn: (event: unknown) => void) {
      listeners.set(type, fn);
    },
    skipWaiting: () => Promise.resolve(),
    clients: { claim: () => Promise.resolve() },
  };

  const mockCaches = {
    open: async () => ({
      addAll: async (requests: Request[]) => {
        cachedUrls = requests.map((request) => request.url);
        cacheModes = requests.map((request) => request.cache);
      },
      put: async () => {},
    }),
    keys: async () => [],
    delete: async () => true,
    match: async () => undefined,
  };

  vm.runInNewContext(swSource, {
    self: mockSelf,
    caches: mockCaches,
    URL,
    Request,
    Response,
    fetch: async () => new Response('ok', { status: 200 }),
  });

  const install = listeners.get('install');
  let installPromise: Promise<unknown> = Promise.resolve();
  install?.({
    waitUntil(p: Promise<unknown>) {
      installPromise = p;
    },
  });

  return {
    installPromise,
    getCachedUrls: () => cachedUrls,
    getCacheModes: () => cacheModes,
  };
}

describe('PWA subpath support for GitHub Pages', () => {
  test('resolves service worker shell urls relative to subpath scope', async () => {
    const subpath = evaluateRealSw('https://kamahir0.github.io/pr-reviewer/sw.js');
    await subpath.installPromise;
    expect(subpath.getCachedUrls()).toEqual([
      'https://kamahir0.github.io/pr-reviewer/',
      'https://kamahir0.github.io/pr-reviewer/index.html',
      'https://kamahir0.github.io/pr-reviewer/manifest.webmanifest',
      'https://kamahir0.github.io/pr-reviewer/icon.svg',
      'https://kamahir0.github.io/pr-reviewer/icon-192.png',
      'https://kamahir0.github.io/pr-reviewer/icon-512.png',
      'https://kamahir0.github.io/pr-reviewer/icon-maskable-512.png',
      'https://kamahir0.github.io/pr-reviewer/icon-180.png',
    ]);

    const root = evaluateRealSw('http://localhost:8787/sw.js');
    await root.installPromise;
    expect(root.getCachedUrls()).toContain('http://localhost:8787/index.html');
    expect(root.getCachedUrls()).toContain('http://localhost:8787/manifest.webmanifest');

    const manifest = JSON.parse(readFileSync(resolve('public/manifest.webmanifest'), 'utf8'));
    expect(manifest.start_url).toBe('./');
    expect(manifest.scope).toBe('./');
    for (const icon of manifest.icons) {
      expect(icon.src.startsWith('./')).toBe(true);
    }
  });

  test('declares and caches the branded app icons with separate maskable artwork', async () => {
    const manifest = JSON.parse(readFileSync(resolve('public/manifest.webmanifest'), 'utf8'));
    expect(manifest.icons).toEqual([
      { src: './icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: './icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: './icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ]);
    const sw = evaluateRealSw('https://example.com/rv-code/sw.js');
    await sw.installPromise;
    expect(sw.getCacheModes()).toEqual(sw.getCachedUrls().map(() => 'reload'));
    for (const icon of manifest.icons) {
      const image = readFileSync(resolve('public', icon.src));
      const [width, height] = icon.sizes.split('x').map(Number);
      expect(image.subarray(1, 4).toString()).toBe('PNG');
      expect(image.readUInt32BE(16)).toBe(width);
      expect(image.readUInt32BE(20)).toBe(height);
      if (icon.purpose === 'maskable') {
        expect(image[25]).toBe(2); // Opaque RGB PNG
      }
      expect(sw.getCachedUrls()).toContain(new URL(icon.src, 'https://example.com/rv-code/').href);
    }
    const html = readFileSync(resolve('index.html'), 'utf8');
    expect(html).toContain('href="%BASE_URL%icon.svg"');
    expect(html).toContain('href="%BASE_URL%icon-180.png"');
    const appleIcon = readFileSync(resolve('public/icon-180.png'));
    expect(appleIcon.readUInt32BE(16)).toBe(180);
    expect(appleIcon.readUInt32BE(20)).toBe(180);
    expect(sw.getCachedUrls()).toContain('https://example.com/rv-code/icon.svg');
    expect(sw.getCachedUrls()).toContain('https://example.com/rv-code/icon-180.png');
  });

  test('skips oauth server probe on static github pages host', () => {
    expect(shouldProbeAuthServer('kamahir0.github.io')).toBe(false);
    expect(shouldProbeAuthServer('USER.GITHUB.IO')).toBe(false);
    expect(shouldProbeAuthServer('localhost')).toBe(true);
    expect(shouldProbeAuthServer('diffcode.example.com')).toBe(true);
  });
});
