import type { AiDiffDigest, FileAnalysis, FileCategory, PrFile, RiskFlag, RiskKind } from '../types/github';

const GENERATED_PATTERNS = [
  /(^|\/)(package-lock\.json|yarn\.lock|pnpm-lock\.yaml|bun\.lockb?|Cargo\.lock|poetry\.lock|uv\.lock|Gemfile\.lock|composer\.lock|go\.sum)$/,
  /(^|\/)(dist|build|out|coverage|\.next|node_modules)\//,
  /\.min\.(js|css|mjs)$/,
  /\.snap$/,
  /\.generated\.[a-z]+$/,
  /\.pb\.(go|ts|js)$/,
];

const TEST_PATTERNS = [
  /(^|\/)(tests?|__tests__|spec|specs)\//i,
  /\.(test|spec)\.[a-z0-9]+$/i,
  /(^|\/)test_[^/]+\.py$/i,
  /_test\.(go|rs|py|rb)$/i,
];

const DEPENDENCY_FILES = /(^|\/)(package\.json|Cargo\.toml|pyproject\.toml|requirements\.txt|go\.mod|build\.gradle(\.kts)?|Gemfile|composer\.json)$/;

const SENSITIVE_CONFIG_PATTERNS = [
  /^\.github\/workflows\//,
  /(^|\/)(\.env(\.|$)|oauth|security|permissions?|Dockerfile|docker-compose)/i,
  /(^|\/)auth(\/|\.[a-z]+$)/i,
  /(^|\/)(tsconfig\.json|vite\.config\.[a-z]+|eslint\.config\.[a-z]+|nginx\.conf)$/,
];

const BYPASS_PATTERNS: Array<{ re: RegExp; label: string }> = [
  { re: /\bas\s+any\b/, label: 'as any' },
  { re: /@ts-ignore\b/, label: '@ts-ignore' },
  { re: /@ts-expect-error\b/, label: '@ts-expect-error' },
  { re: /eslint-disable/, label: 'eslint-disable' },
  { re: /#\s*type:\s*ignore/, label: '# type: ignore' },
  { re: /#\[allow\(/, label: '#[allow(...)]' },
];

const TODO_PATTERN = /\b(TODO|FIXME|HACK|XXX)\b/;

/**
 * ファイルの種別を generated / test / config / source に分類する。
 * AI 生成 PR のロックファイルやスナップショット等のノイズを分離するため。
 * 経緯: initial-pr-reviewer-app / テスト: classifies lockfiles and minified bundles as generated
 */
export function classifyFile(filename: string, patch?: string): FileCategory {
  if (GENERATED_PATTERNS.some((re) => re.test(filename))) return 'generated';
  if (patch && /^\+.*(?:@generated\b|Auto-generated|DO NOT EDIT)/m.test(patch.slice(0, 800))) {
    return 'generated';
  }
  if (TEST_PATTERNS.some((re) => re.test(filename))) return 'test';
  if (
    DEPENDENCY_FILES.test(filename) ||
    /^\.github\/workflows\//.test(filename) ||
    /\.(json|ya?ml|toml|ini|conf|env)$/i.test(filename) ||
    /(^|\/)(Dockerfile|docker-compose)/i.test(filename)
  ) {
    return 'config';
  }
  return 'source';
}

/**
 * テスト削除・型/Lint 回避・大規模差分などの AI レビュー観点のリスクを抽出する。
 * 経緯: initial-pr-reviewer-app / テスト: detects test deletions and type bypass additions
 */
export function analyzeFile(file: PrFile): FileAnalysis {
  const category = classifyFile(file.filename, file.patch);
  const risks: RiskFlag[] = [];

  if (category !== 'generated' && file.changes >= 200) {
    risks.push({
      kind: 'large-diff',
      severity: 'medium',
      label: '大規模差分',
      detail: `${file.changes} 行変更（+${file.additions} / -${file.deletions}）`,
      count: file.changes,
    });
  }

  if (DEPENDENCY_FILES.test(file.filename)) {
    risks.push({
      kind: 'dependency-change',
      severity: 'medium',
      label: '依存関係変更',
      detail: 'パッケージ定義またはバージョンが更新されています',
    });
  }

  if (SENSITIVE_CONFIG_PATTERNS.some((re) => re.test(file.filename))) {
    risks.push({
      kind: 'sensitive-config',
      severity: 'info',
      label: '重要設定',
      detail: 'CI・認証・ビルド設定の変更を含みます',
    });
  }

  if (file.patch && category !== 'generated') {
    const lines = file.patch.split('\n');
    const addedBypass = new Map<string, number>();
    let todoCount = 0;
    let deletedTestLines = 0;

    for (const line of lines) {
      if (line.startsWith('+') && !line.startsWith('+++')) {
        const text = line.slice(1);
        for (const p of BYPASS_PATTERNS) {
          if (p.re.test(text)) {
            addedBypass.set(p.label, (addedBypass.get(p.label) ?? 0) + 1);
          }
        }
        if (TODO_PATTERN.test(text)) todoCount++;
      } else if (line.startsWith('-') && !line.startsWith('---')) {
        if (category === 'test') {
          const text = line.slice(1).trim();
          if (text.length > 0 && !text.startsWith('//') && !text.startsWith('#')) {
            deletedTestLines++;
          }
        }
      }
    }

    if (deletedTestLines > 0) {
      risks.push({
        kind: 'test-deletion',
        severity: 'high',
        label: 'テスト削除/変更',
        detail: `テストコードが ${deletedTestLines} 行削除・変更されています`,
        count: deletedTestLines,
      });
    }

    if (addedBypass.size > 0) {
      const summary = [...addedBypass.entries()].map(([k, v]) => (v > 1 ? `${k}×${v}` : k)).join(', ');
      const total = [...addedBypass.values()].reduce((a, b) => a + b, 0);
      risks.push({
        kind: 'type-or-lint-bypass',
        severity: 'high',
        label: '型/Lint 回避',
        detail: `追加行に検出: ${summary}`,
        count: total,
      });
    }

    if (todoCount > 0) {
      risks.push({
        kind: 'todo-marker',
        severity: 'info',
        label: 'TODO/FIXME',
        detail: `未解決マーカーが ${todoCount} 件追加されています`,
        count: todoCount,
      });
    }
  }

  return {
    filename: file.filename,
    category,
    risks,
    isNoise: category === 'generated',
  };
}

export function buildAiDiffDigest(files: PrFile[]): {
  analyses: Map<string, FileAnalysis>;
  digest: AiDiffDigest;
} {
  const analyses = new Map<string, FileAnalysis>();
  const riskTotals: Record<RiskKind, number> = {
    'large-diff': 0,
    'test-deletion': 0,
    'type-or-lint-bypass': 0,
    'dependency-change': 0,
    'sensitive-config': 0,
    'todo-marker': 0,
  };
  let sourceCount = 0;
  let testCount = 0;
  let configCount = 0;
  let generatedCount = 0;
  let flaggedFileCount = 0;
  const topFlags: Array<{ filename: string; flag: RiskFlag }> = [];

  for (const file of files) {
    const analysis = analyzeFile(file);
    analyses.set(file.filename, analysis);
    if (analysis.category === 'source') sourceCount++;
    else if (analysis.category === 'test') testCount++;
    else if (analysis.category === 'config') configCount++;
    else generatedCount++;

    if (analysis.risks.length > 0) {
      flaggedFileCount++;
      for (const flag of analysis.risks) {
        riskTotals[flag.kind]++;
        topFlags.push({ filename: file.filename, flag });
      }
    }
  }

  const severityOrder = { high: 0, medium: 1, info: 2 };
  topFlags.sort((a, b) => severityOrder[a.flag.severity] - severityOrder[b.flag.severity]);

  return {
    analyses,
    digest: {
      totalFiles: files.length,
      sourceCount,
      testCount,
      configCount,
      generatedCount,
      flaggedFileCount,
      riskTotals,
      topFlags,
    },
  };
}
