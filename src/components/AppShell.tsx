import { useEffect, useLayoutEffect, useState, type PropsWithChildren } from 'react';
import { createDesignTokens } from '../styles/tokens';
import { getAppSettings, onSettingsChanged, type ThemePreference } from '../storage/settings';
import '@fontsource-variable/nunito';
import '../styles/global.css';
import '../styles/polish.css';

const systemTheme = () => typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';

/** Resolves the stored theme preference ("system" follows the OS) and keeps it in sync across open extension pages. */
export function useResolvedTheme(): 'light' | 'dark' {
  const [preference, setPreference] = useState<ThemePreference>('system');
  const [system, setSystem] = useState<'light' | 'dark'>(systemTheme);
  useEffect(() => {
    void getAppSettings().then(settings => settings && setPreference(settings.theme)).catch(() => undefined);
    const stop = onSettingsChanged(settings => setPreference(settings.theme));
    const media = typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: dark)') : undefined;
    const onMedia = () => setSystem(systemTheme());
    media?.addEventListener('change', onMedia);
    return () => { stop(); media?.removeEventListener('change', onMedia); };
  }, []);
  return preference === 'system' ? system : preference;
}

export function AppShell({ children, surface = 'page' }: PropsWithChildren<{ surface?: 'popup' | 'page' }>) {
  const theme = useResolvedTheme();
  useLayoutEffect(() => {
    // Tokens go on <html> so the body background, scrollbars and native controls match the theme too.
    const root = document.documentElement;
    Object.entries(createDesignTokens(theme)).forEach(([key, value]) => root.style.setProperty(key, String(value)));
    root.dataset.theme = theme;
    root.dataset.surface = surface;
    root.style.colorScheme = theme;
  }, [theme, surface]);
  return <main className="app-shell">{children}</main>;
}
