import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import vm from 'node:vm';
import { describe, expect, test } from 'vitest';
import { shouldProbeAuthServer } from '../src/lib/pwaPaths';

function evaluateRealSw(swHref: string) {
  const swSource = readFileSync(resolve('public/sw.js'), 'utf8');
  const listeners = new Map<string, (event: unknown) => void>();
  let cachedUrls: string[] = [];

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
      addAll: async (urls: string[]) => {
        cachedUrls = urls;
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

  test('skips oauth server probe on static github pages host', () => {
    expect(shouldProbeAuthServer('kamahir0.github.io')).toBe(false);
    expect(shouldProbeAuthServer('USER.GITHUB.IO')).toBe(false);
    expect(shouldProbeAuthServer('localhost')).toBe(true);
    expect(shouldProbeAuthServer('diffcode.example.com')).toBe(true);
  });
});
