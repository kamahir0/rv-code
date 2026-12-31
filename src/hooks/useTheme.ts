import { useCallback, useEffect, useMemo, useState } from 'react';
import { invalidateThemeCache } from '../lib/highlighter';
import {
  DEFAULT_THEME_ID,
  getAllThemes,
  loadThemeJson,
  parseCustomVscodeThemeJson,
} from '../lib/themeCatalog';
import {
  loadCustomThemes,
  loadThemeId,
  loadThemePair,
  saveCustomThemes,
  saveLastDarkThemeId,
  saveLastLightThemeId,
  saveThemeId,
} from '../lib/storage';
import { resolveWorkbenchCssVars } from '../lib/workbenchColors';
import type { ThemeCatalogItem } from '../types/theme';

export function useTheme() {
  const [customThemes, setCustomThemes] = useState<ThemeCatalogItem[]>(() => loadCustomThemes());
  const [themeId, setThemeId] = useState<string>(() => loadThemeId());
  const [themePair, setThemePair] = useState(() => loadThemePair());

  const allThemes = useMemo(() => getAllThemes(customThemes), [customThemes]);

  const activeTheme = useMemo(
    () => allThemes.find((t) => t.id === themeId) ?? allThemes.find((t) => t.id === DEFAULT_THEME_ID) ?? allThemes[0],
    [allThemes, themeId],
  );

  const applyThemeVars = useCallback((vars: Record<string, string>, baseType: string, id: string) => {
    const root = document.documentElement;
    for (const [key, value] of Object.entries(vars)) {
      root.style.setProperty(key, value);
    }
    const scheme = baseType === 'light' || baseType === 'hc-light' ? 'light' : 'dark';
    root.dataset.themeId = id;
    root.dataset.colorScheme = scheme;
    root.style.colorScheme = scheme;

    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta && vars['--vsc-titlebar-bg']) {
      meta.setAttribute('content', vars['--vsc-titlebar-bg']);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    // Apply baseline workbench colors immediately so theme switching never flashes unstyled.
    const immediateVars = resolveWorkbenchCssVars(activeTheme.customJson ?? null, activeTheme.baseType);
    applyThemeVars(immediateVars, activeTheme.baseType, activeTheme.id);

    loadThemeJson(activeTheme)
      .then((json) => {
        if (cancelled) return;
        const vars = resolveWorkbenchCssVars(json, activeTheme.baseType);
        applyThemeVars(vars, activeTheme.baseType, activeTheme.id);
      })
      .catch(() => {
        // Keep baseline vars on load failure
      });

    return () => {
      cancelled = true;
    };
  }, [activeTheme, applyThemeVars]);

  const selectTheme = useCallback(
    (id: string) => {
      const target = allThemes.find((t) => t.id === id);
      if (!target) return;
      setThemeId(target.id);
      saveThemeId(target.id);
      const isLight = target.baseType === 'light' || target.baseType === 'hc-light';
      if (isLight) {
        saveLastLightThemeId(target.id);
        setThemePair((prev) => ({ ...prev, lightId: target.id }));
      } else {
        saveLastDarkThemeId(target.id);
        setThemePair((prev) => ({ ...prev, darkId: target.id }));
      }
    },
    [allThemes],
  );

  const toggleDayNight = useCallback(() => {
    const isLight = activeTheme.baseType === 'light' || activeTheme.baseType === 'hc-light';
    selectTheme(isLight ? themePair.darkId : themePair.lightId);
  }, [activeTheme, selectTheme, themePair]);

  const importCustomTheme = useCallback(
    (rawText: string): ThemeCatalogItem => {
      const item = parseCustomVscodeThemeJson(rawText);
      invalidateThemeCache(item.id);
      const next = [...customThemes.filter((t) => t.id !== item.id), item];
      setCustomThemes(next);
      saveCustomThemes(next);
      setThemeId(item.id);
      saveThemeId(item.id);
      const isLight = item.baseType === 'light' || item.baseType === 'hc-light';
      if (isLight) {
        saveLastLightThemeId(item.id);
        setThemePair((prev) => ({ ...prev, lightId: item.id }));
      } else {
        saveLastDarkThemeId(item.id);
        setThemePair((prev) => ({ ...prev, darkId: item.id }));
      }
      return item;
    },
    [customThemes],
  );

  const removeCustomTheme = useCallback(
    (id: string) => {
      const next = customThemes.filter((t) => t.id !== id);
      setCustomThemes(next);
      saveCustomThemes(next);
      if (themeId === id) {
        setThemeId(DEFAULT_THEME_ID);
        saveThemeId(DEFAULT_THEME_ID);
      }
    },
    [customThemes, themeId],
  );

  return {
    allThemes,
    activeTheme,
    selectTheme,
    toggleDayNight,
    importCustomTheme,
    removeCustomTheme,
  };
}
