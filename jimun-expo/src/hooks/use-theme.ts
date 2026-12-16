import { useCSSVariable, useUniwind } from 'uniwind';

const nativeColors = [
  '--color-canvas',
  '--color-surface',
  '--color-ink',
  '--color-muted',
  '--color-line',
  '--color-accent',
  '--color-selection',
  '--color-danger',
  '--color-danger-bg',
  '--color-brand-start',
  '--color-brand-end',
] as const;

export function useTheme() {
  const { theme } = useUniwind();
  const [canvas, surface, ink, muted, line, accent, selection, danger, dangerBg, start, end] = useCSSVariable([...nativeColors]);
  // CSS variables are available to web styles before the client can resolve their values.
  function color(value: string | number | undefined, name: string, fallback: string) {
    return typeof value === 'string' ? value : process.env.EXPO_OS === 'web' ? `var(${name}, ${fallback})` : fallback;
  }

  const selected = color(selection, '--color-selection', '#e9dfff');
  return {
    dark: theme === 'dark',
    background: color(canvas, '--color-canvas', '#f2f0fc'),
    surface: color(surface, '--color-surface', '#fbfaff'),
    text: color(ink, '--color-ink', '#1d1930'),
    textSecondary: color(muted, '--color-muted', '#625a77'),
    outline: color(line, '--color-line', '#ded8ee'),
    accent: color(accent, '--color-accent', '#572cda'),
    backgroundSelected: selected,
    backgroundElement: selected,
    onAccent: '#ffffff',
    errorText: color(danger, '--color-danger', '#ab2647'),
    errorSurface: color(dangerBg, '--color-danger-bg', '#fce8ef'),
    gradient: [color(start, '--color-brand-start', '#7744ed'), color(end, '--color-brand-end', '#522bd7')] as const,
  };
}
