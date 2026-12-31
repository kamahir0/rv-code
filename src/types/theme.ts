export type ThemeCategory = 'builtin' | 'marketplace' | 'custom';

export type ThemeBaseType = 'dark' | 'light' | 'hc-dark' | 'hc-light';

export interface VscodeThemeJson {
  name: string;
  displayName?: string;
  type?: 'dark' | 'light' | 'hc' | 'hcLight';
  colors?: Record<string, string>;
  tokenColors?: Array<{
    name?: string;
    scope?: string | string[];
    settings: {
      foreground?: string;
      background?: string;
      fontStyle?: string;
    };
  }>;
  semanticHighlighting?: boolean;
  semanticTokenColors?: Record<string, unknown>;
  bg?: string;
  fg?: string;
}

export interface ThemeCatalogItem {
  id: string;
  name: string;
  category: ThemeCategory;
  baseType: ThemeBaseType;
  swatches: [string, string, string, string, string];
  /** Present when category === 'custom' */
  customJson?: VscodeThemeJson;
}

export interface HighlightToken {
  content: string;
  color?: string;
  fontStyle?: number;
}
