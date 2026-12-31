import type { ThemeBaseType, VscodeThemeJson } from '../types/theme';

// Official VS Code built-in workbench defaults (Dark / Light / HC Dark / HC Light).
// Shiki's dark-plus.json omits chrome colors like sideBar.background and statusBar.background,
// so overlaying explicit theme colors on top of these defaults recreates VS Code faithfully.
const DARK_DEFAULTS: Record<string, string> = {
  'editor.background': '#1e1e1e',
  'editor.foreground': '#d4d4d4',
  'editorLineNumber.foreground': '#858585',
  'editorLineNumber.activeForeground': '#c6c6c6',
  'editor.lineHighlightBackground': '#2a2d2e',
  'editor.selectionBackground': '#264f78',
  'editor.inactiveSelectionBackground': '#3a3d41',
  'editorIndentGuide.background1': '#404040',
  'editorGutter.background': '#1e1e1e',
  'editorWidget.background': '#252526',
  'editorWidget.border': '#454545',
  'sideBar.background': '#252526',
  'sideBar.foreground': '#cccccc',
  'sideBar.border': '#2b2b2b',
  'sideBarTitle.foreground': '#bbbbbb',
  'sideBarSectionHeader.background': '#383838',
  'sideBarSectionHeader.foreground': '#cccccc',
  'activityBar.background': '#333333',
  'activityBar.foreground': '#ffffff',
  'activityBar.inactiveForeground': '#9e9e9e',
  'activityBar.border': '#2b2b2b',
  'activityBar.activeBorder': '#ffffff',
  'activityBarBadge.background': '#007acc',
  'activityBarBadge.foreground': '#ffffff',
  'titleBar.activeBackground': '#3c3c3c',
  'titleBar.activeForeground': '#cccccc',
  'titleBar.border': '#2b2b2b',
  'statusBar.background': '#007acc',
  'statusBar.foreground': '#ffffff',
  'statusBar.noFolderBackground': '#68217a',
  'statusBar.border': 'transparent',
  'tab.activeBackground': '#1e1e1e',
  'tab.activeForeground': '#ffffff',
  'tab.activeBorderTop': '#007acc',
  'tab.inactiveBackground': '#2d2d2d',
  'tab.inactiveForeground': '#969696',
  'tab.border': '#252526',
  'editorGroupHeader.tabsBackground': '#252526',
  'editorGroupHeader.tabsBorder': '#2b2b2b',
  'panel.background': '#1e1e1e',
  'panel.border': '#3c3c3c',
  'input.background': '#3c3c3c',
  'input.foreground': '#cccccc',
  'input.border': '#3c3c3c',
  'input.placeholderForeground': '#989898',
  'focusBorder': '#007fd4',
  'button.background': '#0e639c',
  'button.foreground': '#ffffff',
  'button.hoverBackground': '#1177bb',
  'button.secondaryBackground': '#3a3d41',
  'button.secondaryForeground': '#ffffff',
  'list.hoverBackground': '#2a2d2e',
  'list.activeSelectionBackground': '#04395e',
  'list.activeSelectionForeground': '#ffffff',
  'list.inactiveSelectionBackground': '#37373d',
  'badge.background': '#4d4d4d',
  'badge.foreground': '#ffffff',
  'descriptionForeground': '#9d9d9d',
  'errorForeground': '#f48771',
  'editorWarning.foreground': '#cca700',
  'editorInfo.foreground': '#3794ff',
  'gitDecoration.addedResourceForeground': '#81b88b',
  'gitDecoration.modifiedResourceForeground': '#e2c08d',
  'gitDecoration.deletedResourceForeground': '#c74e39',
  'gitDecoration.renamedResourceForeground': '#73c991',
  'diffEditor.insertedTextBackground': 'rgba(155, 185, 85, 0.20)',
  'diffEditor.removedTextBackground': 'rgba(255, 0, 0, 0.20)',
  'diffEditor.insertedLineBackground': 'rgba(155, 185, 85, 0.16)',
  'diffEditor.removedLineBackground': 'rgba(255, 0, 0, 0.16)',
  'diffEditor.insertedWordBackground': 'rgba(155, 185, 85, 0.40)',
  'diffEditor.removedWordBackground': 'rgba(255, 80, 80, 0.38)',
  'diffEditor.diagonalFill': 'rgba(204, 204, 204, 0.08)',
  'scrollbarSlider.background': 'rgba(121, 121, 121, 0.40)',
  'scrollbarSlider.hoverBackground': 'rgba(100, 100, 100, 0.70)',
  'menu.background': '#252526',
  'menu.foreground': '#cccccc',
  'menu.border': '#454545',
  'quickInput.background': '#252526',
  'quickInput.foreground': '#cccccc',
  'quickInputList.focusBackground': '#04395e',
};

const LIGHT_DEFAULTS: Record<string, string> = {
  'editor.background': '#ffffff',
  'editor.foreground': '#000000',
  'editorLineNumber.foreground': '#237893',
  'editorLineNumber.activeForeground': '#0b216f',
  'editor.lineHighlightBackground': '#f3f3f3',
  'editor.selectionBackground': '#add6ff',
  'editor.inactiveSelectionBackground': '#e5ebf1',
  'editorIndentGuide.background1': '#d3d3d3',
  'editorGutter.background': '#ffffff',
  'editorWidget.background': '#f3f3f3',
  'editorWidget.border': '#c8c8c8',
  'sideBar.background': '#f3f3f3',
  'sideBar.foreground': '#383838',
  'sideBar.border': '#e4e4e4',
  'sideBarTitle.foreground': '#505050',
  'sideBarSectionHeader.background': '#e8e8e8',
  'sideBarSectionHeader.foreground': '#383838',
  'activityBar.background': '#2c2c2c',
  'activityBar.foreground': '#ffffff',
  'activityBar.inactiveForeground': 'rgba(255, 255, 255, 0.6)',
  'activityBar.border': '#2c2c2c',
  'activityBar.activeBorder': '#ffffff',
  'activityBarBadge.background': '#007acc',
  'activityBarBadge.foreground': '#ffffff',
  'titleBar.activeBackground': '#dddddd',
  'titleBar.activeForeground': '#333333',
  'titleBar.border': '#cccccc',
  'statusBar.background': '#007acc',
  'statusBar.foreground': '#ffffff',
  'statusBar.noFolderBackground': '#68217a',
  'statusBar.border': 'transparent',
  'tab.activeBackground': '#ffffff',
  'tab.activeForeground': '#333333',
  'tab.activeBorderTop': '#007acc',
  'tab.inactiveBackground': '#ececec',
  'tab.inactiveForeground': '#666666',
  'tab.border': '#f3f3f3',
  'editorGroupHeader.tabsBackground': '#f3f3f3',
  'editorGroupHeader.tabsBorder': '#e4e4e4',
  'panel.background': '#ffffff',
  'panel.border': '#e0e0e0',
  'input.background': '#ffffff',
  'input.foreground': '#333333',
  'input.border': '#cecece',
  'input.placeholderForeground': '#767676',
  'focusBorder': '#0090f1',
  'button.background': '#007acc',
  'button.foreground': '#ffffff',
  'button.hoverBackground': '#0062a3',
  'button.secondaryBackground': '#e2e2e2',
  'button.secondaryForeground': '#2b2b2b',
  'list.hoverBackground': '#e8e8e8',
  'list.activeSelectionBackground': '#0060c0',
  'list.activeSelectionForeground': '#ffffff',
  'list.inactiveSelectionBackground': '#e4e6f1',
  'badge.background': '#c4c4c4',
  'badge.foreground': '#333333',
  'descriptionForeground': '#595959',
  'errorForeground': '#a1260d',
  'editorWarning.foreground': '#9d6a00',
  'editorInfo.foreground': '#1a85ff',
  'gitDecoration.addedResourceForeground': '#3b7d42',
  'gitDecoration.modifiedResourceForeground': '#895503',
  'gitDecoration.deletedResourceForeground': '#ad0707',
  'gitDecoration.renamedResourceForeground': '#007100',
  'diffEditor.insertedTextBackground': 'rgba(156, 204, 44, 0.25)',
  'diffEditor.removedTextBackground': 'rgba(255, 0, 0, 0.16)',
  'diffEditor.insertedLineBackground': 'rgba(156, 204, 44, 0.18)',
  'diffEditor.removedLineBackground': 'rgba(255, 0, 0, 0.12)',
  'diffEditor.insertedWordBackground': 'rgba(110, 178, 30, 0.36)',
  'diffEditor.removedWordBackground': 'rgba(220, 40, 40, 0.28)',
  'diffEditor.diagonalFill': 'rgba(34, 34, 34, 0.08)',
  'scrollbarSlider.background': 'rgba(100, 100, 100, 0.30)',
  'scrollbarSlider.hoverBackground': 'rgba(100, 100, 100, 0.55)',
  'menu.background': '#f3f3f3',
  'menu.foreground': '#333333',
  'menu.border': '#c8c8c8',
  'quickInput.background': '#f3f3f3',
  'quickInput.foreground': '#333333',
  'quickInputList.focusBackground': '#0060c0',
};

const HC_DARK_DEFAULTS: Record<string, string> = {
  ...DARK_DEFAULTS,
  'editor.background': '#000000',
  'editor.foreground': '#ffffff',
  'editorGutter.background': '#000000',
  'sideBar.background': '#000000',
  'sideBar.foreground': '#ffffff',
  'sideBar.border': '#6fc3df',
  'activityBar.background': '#000000',
  'activityBar.border': '#6fc3df',
  'titleBar.activeBackground': '#000000',
  'titleBar.border': '#6fc3df',
  'statusBar.background': '#000000',
  'statusBar.foreground': '#ffffff',
  'statusBar.border': '#6fc3df',
  'tab.activeBackground': '#000000',
  'tab.inactiveBackground': '#000000',
  'tab.activeBorderTop': '#f38518',
  'editorGroupHeader.tabsBackground': '#000000',
  'editorGroupHeader.tabsBorder': '#6fc3df',
  'input.background': '#000000',
  'input.border': '#6fc3df',
  'focusBorder': '#f38518',
  'menu.background': '#000000',
  'menu.border': '#6fc3df',
  'quickInput.background': '#000000',
  'diffEditor.insertedLineBackground': 'rgba(102, 204, 102, 0.24)',
  'diffEditor.removedLineBackground': 'rgba(255, 80, 80, 0.24)',
  'diffEditor.insertedWordBackground': 'rgba(102, 204, 102, 0.45)',
  'diffEditor.removedWordBackground': 'rgba(255, 80, 80, 0.45)',
};

const HC_LIGHT_DEFAULTS: Record<string, string> = {
  ...LIGHT_DEFAULTS,
  'editor.background': '#ffffff',
  'editor.foreground': '#000000',
  'editorGutter.background': '#ffffff',
  'sideBar.background': '#ffffff',
  'sideBar.foreground': '#000000',
  'sideBar.border': '#0f4a85',
  'activityBar.background': '#ffffff',
  'activityBar.foreground': '#000000',
  'activityBar.inactiveForeground': '#292929',
  'activityBar.activeBorder': '#0f4a85',
  'activityBar.border': '#0f4a85',
  'titleBar.activeBackground': '#ffffff',
  'titleBar.foreground': '#000000',
  'titleBar.border': '#0f4a85',
  'statusBar.background': '#ffffff',
  'statusBar.foreground': '#000000',
  'statusBar.border': '#0f4a85',
  'tab.activeBackground': '#ffffff',
  'tab.inactiveBackground': '#ffffff',
  'tab.activeBorderTop': '#0f4a85',
  'editorGroupHeader.tabsBackground': '#ffffff',
  'editorGroupHeader.tabsBorder': '#0f4a85',
  'input.background': '#ffffff',
  'input.border': '#0f4a85',
  'focusBorder': '#006bbd',
  'menu.background': '#ffffff',
  'menu.border': '#0f4a85',
  'quickInput.background': '#ffffff',
};

function parseHexColor(color: string): [number, number, number] | null {
  const hex = color.trim();
  if (!/^#[0-9a-fA-F]{3,8}$/.test(hex)) return null;
  if (hex.length === 4 || hex.length === 5) {
    return [
      parseInt(hex[1] + hex[1], 16),
      parseInt(hex[2] + hex[2], 16),
      parseInt(hex[3] + hex[3], 16),
    ];
  }
  return [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ];
}

function toHex(r: number, g: number, b: number): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
  );
}

function shiftLuminance(hex: string, delta: number): string {
  const rgb = parseHexColor(hex);
  if (!rgb) return hex;
  const amount = delta * 255;
  return toHex(rgb[0] + amount, rgb[1] + amount, rgb[2] + amount);
}

function relativeLuminance(hex: string): number {
  const rgb = parseHexColor(hex);
  if (!rgb) return 0;
  const [r, g, b] = rgb.map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function pickReadableForeground(bg: string, preferredDark = '#1e1e1e', preferredLight = '#ffffff'): string {
  return relativeLuminance(bg) > 0.42 ? preferredDark : preferredLight;
}

function getDefaults(baseType: ThemeBaseType): Record<string, string> {
  switch (baseType) {
    case 'light':
      return LIGHT_DEFAULTS;
    case 'hc-dark':
      return HC_DARK_DEFAULTS;
    case 'hc-light':
      return HC_LIGHT_DEFAULTS;
    default:
      return DARK_DEFAULTS;
  }
}

export function inferBaseType(theme: Partial<VscodeThemeJson>, fallback: ThemeBaseType = 'dark'): ThemeBaseType {
  if (theme.name === 'hc-black' || theme.type === 'hc') return 'hc-dark';
  if (theme.name === 'hc-light' || theme.type === 'hcLight') return 'hc-light';
  if (theme.type === 'light') return 'light';
  if (theme.type === 'dark') return 'dark';
  const bg = theme.colors?.['editor.background'] ?? theme.bg;
  if (bg && relativeLuminance(bg) > 0.45) return 'light';
  return fallback;
}

/**
 * VS Code テーマ JSON からワークベンチ全体の `--vsc-*` CSS 変数を解決する。
 * Dark+ / Light+ のように chrome 色が省略されたテーマには VS Code 既定色を補い、
 * 外部テーマで editor.background のみ指定された場合は調和する面色と文字色を導出する。
 * 経緯: initial-pr-reviewer-app / テスト: resolves authentic dark plus workbench chrome colors
 */
export function resolveWorkbenchCssVars(
  theme: VscodeThemeJson | null | undefined,
  baseType: ThemeBaseType,
): Record<string, string> {
  const defaults = getDefaults(baseType);
  const explicit = theme?.colors ?? {};
  const isLight = baseType === 'light' || baseType === 'hc-light';
  const isHc = baseType === 'hc-dark' || baseType === 'hc-light';

  const merged: Record<string, string> = { ...defaults, ...explicit };

  // Keep Dark+ and Light+ exact chrome colors when not explicitly overridden.
  const editorBg = explicit['editor.background'] ?? theme?.bg ?? defaults['editor.background'];
  const editorFg = explicit['editor.foreground'] ?? theme?.fg ?? defaults['editor.foreground'];
  merged['editor.background'] = editorBg;
  merged['editor.foreground'] = editorFg;
  if (!explicit['editorGutter.background']) {
    merged['editorGutter.background'] = editorBg;
  }

  // If a non-default theme defines a distinct editor.background without chrome colors,
  // derive cohesive surfaces so the workbench matches the editor seamlessly.
  const defaultBg = defaults['editor.background'].toLowerCase();
  if (!isHc && editorBg.toLowerCase() !== defaultBg) {
    const dir = isLight ? -1 : 1;
    if (!explicit['sideBar.background']) {
      merged['sideBar.background'] = shiftLuminance(editorBg, dir * -0.025);
    }
    if (!explicit['activityBar.background']) {
      merged['activityBar.background'] = isLight
        ? shiftLuminance(editorBg, -0.06)
        : shiftLuminance(editorBg, 0.03);
    }
    if (!explicit['titleBar.activeBackground']) {
      merged['titleBar.activeBackground'] = shiftLuminance(editorBg, dir * 0.045);
    }
    if (!explicit['editorGroupHeader.tabsBackground']) {
      merged['editorGroupHeader.tabsBackground'] = merged['sideBar.background'];
    }
    if (!explicit['tab.activeBackground']) {
      merged['tab.activeBackground'] = editorBg;
    }
    if (!explicit['tab.inactiveBackground']) {
      merged['tab.inactiveBackground'] = shiftLuminance(merged['sideBar.background'], dir * 0.02);
    }
    if (!explicit['sideBar.border']) {
      merged['sideBar.border'] = shiftLuminance(editorBg, dir * 0.08);
    }
    if (!explicit['titleBar.border']) {
      merged['titleBar.border'] = merged['sideBar.border'];
    }
    if (!explicit['editorGroupHeader.tabsBorder']) {
      merged['editorGroupHeader.tabsBorder'] = merged['sideBar.border'];
    }
    if (!explicit['quickInput.background']) {
      merged['quickInput.background'] = merged['sideBar.background'];
    }
    if (!explicit['menu.background']) {
      merged['menu.background'] = merged['sideBar.background'];
    }
    if (!explicit['sideBar.foreground']) {
      merged['sideBar.foreground'] = editorFg;
    }
    if (!explicit['activityBar.foreground']) {
      merged['activityBar.foreground'] = pickReadableForeground(merged['activityBar.background']);
    }
    if (!explicit['titleBar.activeForeground']) {
      merged['titleBar.activeForeground'] = pickReadableForeground(merged['titleBar.activeBackground']);
    }
    if (!explicit['tab.activeForeground']) {
      merged['tab.activeForeground'] = editorFg;
    }
  }

  // Ensure statusBar foreground stays readable against custom statusBar.background
  if (explicit['statusBar.background'] && !explicit['statusBar.foreground']) {
    merged['statusBar.foreground'] = pickReadableForeground(explicit['statusBar.background']);
  }

  const quickFocusBg = merged['quickInputList.focusBackground'];
  const quickFocusFg =
    explicit['quickInputList.focusForeground'] ??
    explicit['list.activeSelectionForeground'] ??
    pickReadableForeground(quickFocusBg);

  // Ensure diff line/word tint defaults remain subtle and legible
  const diffInsertedLine =
    explicit['diffEditor.insertedLineBackground'] ??
    explicit['diffEditor.insertedTextBackground'] ??
    defaults['diffEditor.insertedLineBackground'];
  const diffRemovedLine =
    explicit['diffEditor.removedLineBackground'] ??
    explicit['diffEditor.removedTextBackground'] ??
    defaults['diffEditor.removedLineBackground'];
  const diffInsertedWord =
    explicit['diffEditor.insertedTextBackground'] && !explicit['diffEditor.insertedLineBackground']
      ? explicit['diffEditor.insertedTextBackground']
      : defaults['diffEditor.insertedWordBackground'];
  const diffRemovedWord =
    explicit['diffEditor.removedTextBackground'] && !explicit['diffEditor.removedLineBackground']
      ? explicit['diffEditor.removedTextBackground']
      : defaults['diffEditor.removedWordBackground'];

  return {
    '--vsc-editor-bg': merged['editor.background'],
    '--vsc-editor-fg': merged['editor.foreground'],
    '--vsc-line-number-fg': merged['editorLineNumber.foreground'],
    '--vsc-line-number-active-fg': merged['editorLineNumber.activeForeground'],
    '--vsc-line-highlight-bg': merged['editor.lineHighlightBackground'],
    '--vsc-selection-bg': merged['editor.selectionBackground'],
    '--vsc-inactive-selection-bg': merged['editor.inactiveSelectionBackground'],
    '--vsc-indent-guide': merged['editorIndentGuide.background1'],
    '--vsc-gutter-bg': merged['editorGutter.background'],
    '--vsc-widget-bg': merged['editorWidget.background'],
    '--vsc-widget-border': merged['editorWidget.border'],
    '--vsc-sidebar-bg': merged['sideBar.background'],
    '--vsc-sidebar-fg': merged['sideBar.foreground'],
    '--vsc-sidebar-border': merged['sideBar.border'],
    '--vsc-sidebar-title-fg': merged['sideBarTitle.foreground'],
    '--vsc-sidebar-section-bg': merged['sideBarSectionHeader.background'],
    '--vsc-sidebar-section-fg': merged['sideBarSectionHeader.foreground'],
    '--vsc-activitybar-bg': merged['activityBar.background'],
    '--vsc-activitybar-fg': merged['activityBar.foreground'],
    '--vsc-activitybar-inactive-fg': merged['activityBar.inactiveForeground'],
    '--vsc-activitybar-border': merged['activityBar.border'],
    '--vsc-activitybar-active-border': merged['activityBar.activeBorder'],
    '--vsc-badge-accent-bg': merged['activityBarBadge.background'],
    '--vsc-badge-accent-fg': merged['activityBarBadge.foreground'],
    '--vsc-titlebar-bg': merged['titleBar.activeBackground'],
    '--vsc-titlebar-fg': merged['titleBar.activeForeground'],
    '--vsc-titlebar-border': merged['titleBar.border'],
    '--vsc-statusbar-bg': merged['statusBar.background'],
    '--vsc-statusbar-fg': merged['statusBar.foreground'],
    '--vsc-statusbar-border': merged['statusBar.border'],
    '--vsc-tab-active-bg': merged['tab.activeBackground'],
    '--vsc-tab-active-fg': merged['tab.activeForeground'],
    '--vsc-tab-active-border-top': merged['tab.activeBorderTop'],
    '--vsc-tab-inactive-bg': merged['tab.inactiveBackground'],
    '--vsc-tab-inactive-fg': merged['tab.inactiveForeground'],
    '--vsc-tab-border': merged['tab.border'],
    '--vsc-tabs-bg': merged['editorGroupHeader.tabsBackground'],
    '--vsc-tabs-border': merged['editorGroupHeader.tabsBorder'],
    '--vsc-panel-bg': merged['panel.background'],
    '--vsc-panel-border': merged['panel.border'],
    '--vsc-input-bg': merged['input.background'],
    '--vsc-input-fg': merged['input.foreground'],
    '--vsc-input-border': merged['input.border'],
    '--vsc-input-placeholder': merged['input.placeholderForeground'],
    '--vsc-focus-border': merged['focusBorder'],
    '--vsc-btn-bg': merged['button.background'],
    '--vsc-btn-fg': merged['button.foreground'],
    '--vsc-btn-hover-bg': merged['button.hoverBackground'],
    '--vsc-btn-secondary-bg': merged['button.secondaryBackground'],
    '--vsc-btn-secondary-fg': merged['button.secondaryForeground'],
    '--vsc-list-hover-bg': merged['list.hoverBackground'],
    '--vsc-list-active-bg': merged['list.activeSelectionBackground'],
    '--vsc-list-active-fg': merged['list.activeSelectionForeground'],
    '--vsc-list-inactive-bg': merged['list.inactiveSelectionBackground'],
    '--vsc-badge-bg': merged['badge.background'],
    '--vsc-badge-fg': merged['badge.foreground'],
    '--vsc-description-fg': merged['descriptionForeground'],
    '--vsc-error-fg': merged['errorForeground'],
    '--vsc-warning-fg': merged['editorWarning.foreground'],
    '--vsc-info-fg': merged['editorInfo.foreground'],
    '--vsc-git-added': merged['gitDecoration.addedResourceForeground'],
    '--vsc-git-modified': merged['gitDecoration.modifiedResourceForeground'],
    '--vsc-git-deleted': merged['gitDecoration.deletedResourceForeground'],
    '--vsc-git-renamed': merged['gitDecoration.renamedResourceForeground'],
    '--vsc-diff-ins-line': diffInsertedLine,
    '--vsc-diff-del-line': diffRemovedLine,
    '--vsc-diff-ins-word': diffInsertedWord,
    '--vsc-diff-del-word': diffRemovedWord,
    '--vsc-diff-diagonal': merged['diffEditor.diagonalFill'],
    '--vsc-scrollbar': merged['scrollbarSlider.background'],
    '--vsc-scrollbar-hover': merged['scrollbarSlider.hoverBackground'],
    '--vsc-menu-bg': merged['menu.background'],
    '--vsc-menu-fg': merged['menu.foreground'],
    '--vsc-menu-border': merged['menu.border'],
    '--vsc-quick-bg': merged['quickInput.background'],
    '--vsc-quick-fg': merged['quickInput.foreground'],
    '--vsc-quick-focus-bg': quickFocusBg,
    '--vsc-quick-focus-fg': quickFocusFg,
  };
}
