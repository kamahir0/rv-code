import type { CSSProperties } from 'react';
import setiThemeRaw from '../themes/vs-seti-icon-theme.json';
import { detectLanguage } from '../lib/langMap';

interface SetiIconDef {
  fontCharacter?: string;
  fontColor?: string;
}

interface SetiThemeData {
  file?: string;
  iconDefinitions: Record<string, SetiIconDef>;
  fileExtensions: Record<string, string>;
  fileNames: Record<string, string>;
  languageIds: Record<string, string>;
  light?: {
    file?: string;
    fileExtensions?: Record<string, string>;
    fileNames?: Record<string, string>;
    languageIds?: Record<string, string>;
  };
}

const SETI = setiThemeRaw as SetiThemeData;

export type UnitySvgKind =
  | 'unity-scene'
  | 'unity-prefab'
  | 'unity-material'
  | 'unity-meta'
  | 'unity-asset'
  | 'shader';

const UNITY_EXT_MAP: Record<string, UnitySvgKind> = {
  unity: 'unity-scene',
  prefab: 'unity-prefab',
  mat: 'unity-material',
  meta: 'unity-meta',
  asset: 'unity-asset',
  controller: 'unity-asset',
  anim: 'unity-asset',
  shader: 'shader',
  hlsl: 'shader',
  cginc: 'shader',
  compute: 'shader',
};

const UNITY_SVG_SPECS: Record<UnitySvgKind, { color: string; label?: string; shape: 'unity' | 'meta' | 'badge' }> = {
  'unity-scene': { color: '#4f8fe6', shape: 'unity' },
  'unity-prefab': { color: '#2b82e6', shape: 'unity' },
  'unity-material': { color: '#e5734d', shape: 'unity' },
  'unity-meta': { color: '#7d8792', shape: 'meta' },
  'unity-asset': { color: '#7ca362', label: 'A', shape: 'badge' },
  shader: { color: '#b56dc0', label: 'S', shape: 'badge' },
};

// VS Code's Seti JSON leaves well-known filenames/extensions to built-in language IDs or special overrides.
const LANG_TO_SETI_ID: Record<string, string> = {
  tsx: 'typescriptreact',
  jsx: 'javascriptreact',
  bash: 'shellscript',
  sh: 'shellscript',
  zsh: 'shellscript',
  yml: 'yaml',
  ini: 'properties',
};

const EXTRA_BASENAME_DEFS: Record<string, string> = {
  'package.json': '_npm',
  'package-lock.json': '_npm',
  'pnpm-lock.yaml': '_lock',
  'bun.lock': '_lock',
  'bun.lockb': '_lock',
  'cargo.lock': '_lock',
  'poetry.lock': '_lock',
  'uv.lock': '_lock',
  'gemfile.lock': '_lock',
  'composer.lock': '_lock',
  'go.sum': '_lock',
  '.gitignore': '_git',
  '.gitattributes': '_git',
  '.gitmodules': '_git',
  '.editorconfig': '_config',
  '.env': '_config',
  dockerfile: '_docker',
};

const EXTRA_EXT_DEFS: Record<string, string> = {
  lock: '_lock',
  csproj: '_xml',
  sln: '_xml',
  uxml: '_xml',
  uss: '_css',
  asmdef: '_json',
  asmref: '_json',
  mdx: '_markdown',
  mts: '_typescript',
  cts: '_typescript',
  mjs: '_javascript',
  cjs: '_javascript',
};

function decodeFontChar(raw?: string): string {
  if (!raw) return '';
  const m = /^\\([0-9a-fA-F]+)$/.exec(raw);
  if (!m) return raw;
  return String.fromCodePoint(parseInt(m[1], 16));
}

const DARK_COLOR_OVERRIDES: Record<string, string> = {
  _npm: '#7b939f',
  _git: '#f14e32',
};

const LIGHT_COLOR_OVERRIDES: Record<string, string> = {
  _default_light: '#6e7781',
  _json_light: '#8a6f00',
  _javascript_light: '#8a6f00',
  _lock_light: '#4f7a24',
};

function hasKey<T extends object>(obj: T | undefined, key: string): boolean {
  return Boolean(obj && Object.hasOwn(obj, key));
}

function resolveDefId(filename: string): { darkDefId: string; lightDefId: string } {
  const slashIdx = filename.lastIndexOf('/');
  const base = (slashIdx >= 0 ? filename.slice(slashIdx + 1) : filename).toLowerCase();

  // 1. Exact filename match (Seti fileNames -> extra overrides)
  if (hasKey(SETI.fileNames, base)) {
    const darkDefId = SETI.fileNames[base];
    const lightDefId =
      hasKey(SETI.light?.fileNames, base)
        ? SETI.light!.fileNames![base]
        : hasKey(SETI.iconDefinitions, `${darkDefId}_light`)
          ? `${darkDefId}_light`
          : darkDefId;
    return { darkDefId, lightDefId };
  }
  if (hasKey(EXTRA_BASENAME_DEFS, base)) {
    const darkDefId = EXTRA_BASENAME_DEFS[base];
    const lightDefId = hasKey(SETI.iconDefinitions, `${darkDefId}_light`) ? `${darkDefId}_light` : darkDefId;
    return { darkDefId, lightDefId };
  }
  if (base.startsWith('.env.')) {
    return { darkDefId: '_config', lightDefId: '_config_light' };
  }
  if (base.startsWith('dockerfile.')) {
    return { darkDefId: '_docker', lightDefId: '_docker_light' };
  }

  // 2. Longest extension match (Seti fileExtensions -> extra overrides)
  const parts = base.split('.');
  if (parts.length > 1) {
    for (let i = 1; i < parts.length; i++) {
      const ext = parts.slice(i).join('.');
      if (hasKey(SETI.fileExtensions, ext)) {
        const darkDefId = SETI.fileExtensions[ext];
        const lightDefId =
          hasKey(SETI.light?.fileExtensions, ext)
            ? SETI.light!.fileExtensions![ext]
            : hasKey(SETI.iconDefinitions, `${darkDefId}_light`)
              ? `${darkDefId}_light`
              : darkDefId;
        return { darkDefId, lightDefId };
      }
      if (hasKey(EXTRA_EXT_DEFS, ext)) {
        const darkDefId = EXTRA_EXT_DEFS[ext];
        const lightDefId = hasKey(SETI.iconDefinitions, `${darkDefId}_light`) ? `${darkDefId}_light` : darkDefId;
        return { darkDefId, lightDefId };
      }
    }
  }

  // 3. Language ID lookup (matches VS Code Seti theme resolution)
  const rawLang = detectLanguage(base);
  const langId = hasKey(LANG_TO_SETI_ID, rawLang) ? LANG_TO_SETI_ID[rawLang] : rawLang;
  if (langId && langId !== 'text' && hasKey(SETI.languageIds, langId)) {
    const darkDefId = SETI.languageIds[langId];
    const lightDefId =
      hasKey(SETI.light?.languageIds, langId)
        ? SETI.light!.languageIds![langId]
        : hasKey(SETI.iconDefinitions, `${darkDefId}_light`)
          ? `${darkDefId}_light`
          : darkDefId;
    return { darkDefId, lightDefId };
  }

  // 4. Default Seti file icon
  const darkDefId = SETI.file ?? '_default';
  const lightDefId = SETI.light?.file ?? `${darkDefId}_light`;
  return { darkDefId, lightDefId };
}

export interface ResolvedFileIcon {
  source: 'unity-svg' | 'seti';
  kind: string;
  glyph?: string;
  darkColor?: string;
  lightColor?: string;
}

export function resolveFileIcon(filename: string): ResolvedFileIcon {
  const slashIdx = filename.lastIndexOf('/');
  const base = (slashIdx >= 0 ? filename.slice(slashIdx + 1) : filename).toLowerCase();
  const dotIdx = base.lastIndexOf('.');
  if (dotIdx > 0) {
    const ext = base.slice(dotIdx + 1);
    if (hasKey(UNITY_EXT_MAP, ext)) {
      return { source: 'unity-svg', kind: UNITY_EXT_MAP[ext] };
    }
  }

  // Seti 本家の定義（fileNames → fileExtensions → languageIds → _default）で解決し、
  // Unity 固有の非 Seti 拡張子のみ軽量 SVG で補完する。
  // 経緯: seti-icons-clean-tabs / テスト: maps unity common and fallback file icons
  const { darkDefId, lightDefId } = resolveDefId(filename);
  const darkDef = SETI.iconDefinitions[darkDefId] ?? SETI.iconDefinitions._default;
  const lightDef = SETI.iconDefinitions[lightDefId] ?? darkDef;
  const kind = darkDefId === '_default' ? 'generic' : darkDefId.replace(/^_+/, '');

  return {
    source: 'seti',
    kind,
    glyph: decodeFontChar(darkDef?.fontCharacter),
    darkColor: DARK_COLOR_OVERRIDES[darkDefId] ?? darkDef?.fontColor ?? '#d4d7d6',
    lightColor: LIGHT_COLOR_OVERRIDES[lightDefId] ?? lightDef?.fontColor ?? darkDef?.fontColor ?? '#4d5760',
  };
}

export function resolveFileIconKind(filename: string): string {
  return resolveFileIcon(filename).kind;
}

interface FileIconProps {
  filename: string;
  size?: number;
  className?: string;
}

export function FileIcon({ filename, size = 14, className }: FileIconProps) {
  const resolved = resolveFileIcon(filename);

  if (resolved.source === 'seti') {
    const style = {
      width: size,
      height: size,
      fontSize: Math.round(size * 1.45),
      '--dc-seti-dark': resolved.darkColor,
      '--dc-seti-light': resolved.lightColor,
    } as CSSProperties;

    return (
      <span
        className={className ? `dc-file-icon dc-seti-icon ${className}` : 'dc-file-icon dc-seti-icon'}
        style={style}
        data-icon-kind={resolved.kind}
        data-icon-source="seti"
        aria-hidden="true"
      >
        {resolved.glyph}
      </span>
    );
  }

  const kind = resolved.kind as UnitySvgKind;
  const spec = UNITY_SVG_SPECS[kind];

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      className={className ? `dc-file-icon ${className}` : 'dc-file-icon'}
      data-icon-kind={kind}
      data-icon-source="unity-svg"
      aria-hidden="true"
    >
      {spec.shape === 'unity' && (
        <>
          <polygon
            points="8,1.8 13.5,5 13.5,11 8,14.2 2.5,11 2.5,5"
            stroke={spec.color}
            strokeWidth="1.2"
            fill={spec.color}
            fillOpacity={kind === 'unity-prefab' ? 0.28 : 0.14}
          />
          <path d="M8 1.8V8M13.5 5 8 8M2.5 5 8 8M8 8v6.2" stroke={spec.color} strokeWidth="1" strokeOpacity="0.7" />
        </>
      )}
      {spec.shape === 'meta' && (
        <>
          <path d="M3.5 2.5h6l3 3v8h-9z" stroke={spec.color} strokeWidth="1.15" strokeDasharray="2 1.2" />
          <path d="M9.5 2.5v3h3" stroke={spec.color} strokeWidth="1.1" />
        </>
      )}
      {spec.shape === 'badge' && (
        <>
          <rect x="1.5" y="2" width="13" height="12" rx="2" fill={spec.color} fillOpacity="0.16" stroke={spec.color} strokeWidth="1" strokeOpacity="0.55" />
          <text
            x="8"
            y="10.7"
            textAnchor="middle"
            fill={spec.color}
            fontSize="8"
            fontWeight="700"
            fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
          >
            {spec.label}
          </text>
        </>
      )}
    </svg>
  );
}
