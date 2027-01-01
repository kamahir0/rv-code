export type FileIconKind =
  | 'csharp'
  | 'unity-scene'
  | 'unity-prefab'
  | 'unity-material'
  | 'shader'
  | 'unity-meta'
  | 'unity-asset'
  | 'typescript'
  | 'react'
  | 'javascript'
  | 'json'
  | 'markdown'
  | 'style'
  | 'html'
  | 'xml'
  | 'python'
  | 'rust'
  | 'go'
  | 'java'
  | 'kotlin'
  | 'swift'
  | 'cpp'
  | 'ruby'
  | 'php'
  | 'sql'
  | 'shell'
  | 'yaml'
  | 'toml'
  | 'env'
  | 'image'
  | 'lock'
  | 'git'
  | 'docker'
  | 'generic';

interface IconSpec {
  color: string;
  label?: string;
  shape: 'badge' | 'unity' | 'meta' | 'doc' | 'image' | 'lock' | 'gear';
}

const ICON_SPECS: Record<FileIconKind, IconSpec> = {
  csharp: { color: '#68b684', label: 'C#', shape: 'badge' },
  'unity-scene': { color: '#4f8fe6', shape: 'unity' },
  'unity-prefab': { color: '#2b82e6', shape: 'unity' },
  'unity-material': { color: '#e5734d', shape: 'unity' },
  shader: { color: '#b56dc0', label: 'S', shape: 'badge' },
  'unity-meta': { color: '#7d8792', shape: 'meta' },
  'unity-asset': { color: '#7ca362', label: 'A', shape: 'badge' },
  typescript: { color: '#3178c6', label: 'TS', shape: 'badge' },
  react: { color: '#22a6d6', label: 'R', shape: 'badge' },
  javascript: { color: '#c49d10', label: 'JS', shape: 'badge' },
  json: { color: '#e2c08d', label: '{}', shape: 'badge' },
  markdown: { color: '#569cd6', label: 'M', shape: 'badge' },
  style: { color: '#42a5f5', label: '#', shape: 'badge' },
  html: { color: '#e44d26', label: '<>', shape: 'badge' },
  xml: { color: '#e08e5a', label: 'X', shape: 'badge' },
  python: { color: '#4b8bbe', label: 'PY', shape: 'badge' },
  rust: { color: '#dea584', label: 'RS', shape: 'badge' },
  go: { color: '#00add8', label: 'GO', shape: 'badge' },
  java: { color: '#f89820', label: 'J', shape: 'badge' },
  kotlin: { color: '#a97bff', label: 'KT', shape: 'badge' },
  swift: { color: '#f05138', label: 'SW', shape: 'badge' },
  cpp: { color: '#659ad2', label: 'C+', shape: 'badge' },
  ruby: { color: '#cc342d', label: 'RB', shape: 'badge' },
  php: { color: '#8892be', label: 'PH', shape: 'badge' },
  sql: { color: '#e38c00', label: 'DB', shape: 'badge' },
  shell: { color: '#89e051', label: 'SH', shape: 'badge' },
  yaml: { color: '#cb6b73', label: 'Y', shape: 'badge' },
  toml: { color: '#9c9ea1', shape: 'gear' },
  env: { color: '#ecc846', shape: 'gear' },
  image: { color: '#a074c4', shape: 'image' },
  lock: { color: '#9da5b4', shape: 'lock' },
  git: { color: '#f14e32', label: 'G', shape: 'badge' },
  docker: { color: '#2496ed', label: 'D', shape: 'badge' },
  generic: { color: '#8c959f', shape: 'doc' },
};

const BASENAME_MAP: Record<string, FileIconKind> = {
  dockerfile: 'docker',
  'docker-compose.yml': 'docker',
  'docker-compose.yaml': 'docker',
  '.gitignore': 'git',
  '.gitattributes': 'git',
  '.gitmodules': 'git',
  '.env': 'env',
  'package-lock.json': 'lock',
  'yarn.lock': 'lock',
  'pnpm-lock.yaml': 'lock',
  'bun.lock': 'lock',
  'bun.lockb': 'lock',
  'cargo.lock': 'lock',
  'poetry.lock': 'lock',
  'uv.lock': 'lock',
  'gemfile.lock': 'lock',
  'composer.lock': 'lock',
  'go.sum': 'lock',
};

const EXT_MAP: Record<string, FileIconKind> = {
  cs: 'csharp',
  unity: 'unity-scene',
  prefab: 'unity-prefab',
  mat: 'unity-material',
  shader: 'shader',
  hlsl: 'shader',
  cginc: 'shader',
  compute: 'shader',
  meta: 'unity-meta',
  asset: 'unity-asset',
  controller: 'unity-asset',
  anim: 'unity-asset',
  asmdef: 'json',
  asmref: 'json',
  ts: 'typescript',
  mts: 'typescript',
  cts: 'typescript',
  tsx: 'react',
  jsx: 'react',
  js: 'javascript',
  mjs: 'javascript',
  cjs: 'javascript',
  json: 'json',
  jsonc: 'json',
  md: 'markdown',
  mdx: 'markdown',
  css: 'style',
  scss: 'style',
  sass: 'style',
  less: 'style',
  html: 'html',
  htm: 'html',
  xml: 'xml',
  csproj: 'xml',
  sln: 'xml',
  uxml: 'xml',
  uss: 'style',
  py: 'python',
  rs: 'rust',
  go: 'go',
  java: 'java',
  kt: 'kotlin',
  kts: 'kotlin',
  swift: 'swift',
  c: 'cpp',
  cpp: 'cpp',
  cc: 'cpp',
  cxx: 'cpp',
  h: 'cpp',
  hpp: 'cpp',
  rb: 'ruby',
  php: 'php',
  sql: 'sql',
  sh: 'shell',
  bash: 'shell',
  zsh: 'shell',
  ps1: 'shell',
  yml: 'yaml',
  yaml: 'yaml',
  toml: 'toml',
  ini: 'toml',
  env: 'env',
  svg: 'image',
  png: 'image',
  jpg: 'image',
  jpeg: 'image',
  webp: 'image',
  gif: 'image',
  ico: 'image',
  lock: 'lock',
};

export function resolveFileIconKind(filename: string): FileIconKind {
  const slashIdx = filename.lastIndexOf('/');
  const base = (slashIdx >= 0 ? filename.slice(slashIdx + 1) : filename).toLowerCase();
  if (base in BASENAME_MAP) return BASENAME_MAP[base];
  if (base.startsWith('.env.')) return 'env';
  if (base.startsWith('dockerfile.')) return 'docker';
  const dotIdx = base.lastIndexOf('.');
  if (dotIdx > 0) {
    const ext = base.slice(dotIdx + 1);
// Unity や主要言語の拡張子を軽量 SVG で識別し、未知の拡張子は generic に倒す。
// 経緯: polish-vscode-workbench-ux / テスト: maps unity common and fallback file icons
    if (ext in EXT_MAP) return EXT_MAP[ext];
  }
  return 'generic';
}

interface FileIconProps {
  filename: string;
  size?: number;
  className?: string;
}

export function FileIcon({ filename, size = 14, className }: FileIconProps) {
  const kind = resolveFileIconKind(filename);
  const spec = ICON_SPECS[kind];

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      className={className ? `dc-file-icon ${className}` : 'dc-file-icon'}
      data-icon-kind={kind}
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
      {spec.shape === 'doc' && (
        <>
          <path d="M3.5 2.2h6l3 3v8.6h-9z" stroke={spec.color} strokeWidth="1.2" />
          <path d="M9.5 2.2v3h3M5.5 8.2h5M5.5 10.7h3.6" stroke={spec.color} strokeWidth="1.1" strokeLinecap="round" />
        </>
      )}
      {spec.shape === 'image' && (
        <>
          <rect x="2.2" y="2.8" width="11.6" height="10.4" rx="1.4" stroke={spec.color} strokeWidth="1.2" />
          <circle cx="5.7" cy="6.1" r="1.2" fill={spec.color} />
          <path d="M3.2 11.4 6.6 8l2.2 2.2 1.8-1.8 2.2 3" stroke={spec.color} strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
      {spec.shape === 'lock' && (
        <>
          <rect x="3.5" y="7.2" width="9" height="6.3" rx="1.2" stroke={spec.color} strokeWidth="1.2" fill={spec.color} fillOpacity="0.16" />
          <path d="M5.4 7.2V5.3a2.6 2.6 0 0 1 5.2 0v1.9" stroke={spec.color} strokeWidth="1.2" />
        </>
      )}
      {spec.shape === 'gear' && (
        <>
          <circle cx="8" cy="8" r="2.2" stroke={spec.color} strokeWidth="1.2" />
          <path d="M8 2.2v1.6M8 12.2v1.6M2.2 8h1.6M12.2 8h1.6M3.9 3.9l1.1 1.1M11 11l1.1 1.1M12.1 3.9 11 5M5 11l-1.1 1.1" stroke={spec.color} strokeWidth="1.2" strokeLinecap="round" />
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
            fontSize={(spec.label?.length ?? 1) > 1 ? '6.6' : '8'}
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
