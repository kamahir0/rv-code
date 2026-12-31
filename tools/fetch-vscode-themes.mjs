#!/usr/bin/env node
// Fetches official VS Code built-in themes (MIT) not already bundled in @shikijs/themes,
// resolves JSON "include" chains, strips JSONC comments safely, and writes clean JSON
// files to src/themes/builtin/.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = join(ROOT, 'src/themes/builtin');

const VSCODE_BASE = 'https://raw.githubusercontent.com/microsoft/vscode/main/extensions';

const BUILTIN_TARGETS = [
  { id: 'dark-modern', displayName: 'Dark Modern', type: 'dark', file: 'theme-defaults/themes/dark_modern.json' },
  { id: 'light-modern', displayName: 'Light Modern', type: 'light', file: 'theme-defaults/themes/light_modern.json' },
  { id: 'dark-vs', displayName: 'Dark (Visual Studio)', type: 'dark', file: 'theme-defaults/themes/dark_vs.json' },
  { id: 'light-vs', displayName: 'Light (Visual Studio)', type: 'light', file: 'theme-defaults/themes/light_vs.json' },
  { id: 'hc-black', displayName: 'Dark High Contrast', type: 'dark', file: 'theme-defaults/themes/hc_black.json' },
  { id: 'hc-light', displayName: 'Light High Contrast', type: 'light', file: 'theme-defaults/themes/hc_light.json' },
  { id: 'abyss', displayName: 'Abyss', type: 'dark', file: 'theme-abyss/themes/abyss-color-theme.json' },
  { id: 'kimbie-dark', displayName: 'Kimbie Dark', type: 'dark', file: 'theme-kimbie-dark/themes/kimbie-dark-color-theme.json' },
  { id: 'monokai-dimmed', displayName: 'Monokai Dimmed', type: 'dark', file: 'theme-monokai-dimmed/themes/dimmed-monokai-color-theme.json' },
  { id: 'quiet-light', displayName: 'Quiet Light', type: 'light', file: 'theme-quietlight/themes/quietlight-color-theme.json' },
  { id: 'tomorrow-night-blue', displayName: 'Tomorrow Night Blue', type: 'dark', file: 'theme-tomorrow-night-blue/themes/tomorrow-night-blue-color-theme.json' },
];

function stripJsonc(text) {
  let out = '';
  let inString = false;
  let escaped = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];
    if (inString) {
      out += ch;
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') {
      inString = true;
      out += ch;
      continue;
    }
    if (ch === '/' && next === '/') {
      while (i < text.length && text[i] !== '\n') i++;
      out += '\n';
      continue;
    }
    if (ch === '/' && next === '*') {
      i += 2;
      while (i < text.length && !(text[i] === '*' && text[i + 1] === '/')) i++;
      i++;
      continue;
    }
    out += ch;
  }
  return out.replace(/,\s*([}\]])/g, '$1');
}

const cache = new Map();
async function fetchJsonc(relPath) {
  if (cache.has(relPath)) return cache.get(relPath);
  const url = `${VSCODE_BASE}/${relPath}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to fetch ${url}: HTTP ${res.status}`);
  const parsed = JSON.parse(stripJsonc(await res.text()));
  cache.set(relPath, parsed);
  return parsed;
}

function mergeTheme(base, child) {
  const colors = { ...(base.colors ?? {}), ...(child.colors ?? {}) };
  const tokenColors = [...(base.tokenColors ?? []), ...(child.tokenColors ?? [])];
  const semanticTokenColors = {
    ...(base.semanticTokenColors ?? {}),
    ...(child.semanticTokenColors ?? {}),
  };
  const merged = { ...base, ...child, colors, tokenColors };
  if (Object.keys(semanticTokenColors).length > 0) {
    merged.semanticTokenColors = semanticTokenColors;
  }
  delete merged.include;
  return merged;
}

async function resolveTheme(relPath, seen = new Set()) {
  if (seen.has(relPath)) throw new Error(`Circular include detected: ${relPath}`);
  seen.add(relPath);
  const raw = await fetchJsonc(relPath);
  if (!raw.include) return raw;
  const dir = relPath.slice(0, relPath.lastIndexOf('/'));
  const normalized = raw.include.startsWith('./')
    ? `${dir}/${raw.include.slice(2)}`
    : `${dir}/${raw.include}`;
  const parent = await resolveTheme(normalized, seen);
  return mergeTheme(parent, raw);
}

mkdirSync(OUT_DIR, { recursive: true });

for (const target of BUILTIN_TARGETS) {
  const resolved = await resolveTheme(target.file);
  const cleaned = {
    name: target.id,
    displayName: target.displayName,
    type: target.type,
    colors: resolved.colors ?? {},
    tokenColors: resolved.tokenColors ?? [],
    ...(resolved.semanticHighlighting !== undefined ? { semanticHighlighting: resolved.semanticHighlighting } : {}),
    ...(resolved.semanticTokenColors ? { semanticTokenColors: resolved.semanticTokenColors } : {}),
  };
  const outPath = join(OUT_DIR, `${target.id}.json`);
  writeFileSync(outPath, `${JSON.stringify(cleaned, null, 2)}\n`, 'utf8');
  console.log(`✓ ${target.id} (${Object.keys(cleaned.colors).length} colors, ${cleaned.tokenColors.length} token rules)`);
}
