/**
 * Below are the colors that are used in the app. The colors are defined in the light and dark mode.
 * There are many other ways to style your app. For example, [Nativewind](https://www.nativewind.dev/), [Tamagui](https://tamagui.dev/), [unistyles](https://unistyl.es/), etc.
 */

import '@/global.css';

import { Platform } from 'react-native';

export const Brand = {
  violet: '#392480',
  ink: '#211641',
  lime: '#E1FA70',
  mist: '#F0EAFE',
} as const;

export const Colors = {
  light: {
    text: '#241C35',
    background: '#F9F7FC',
    surface: '#FFFFFF',
    outline: '#DFD8E9',
    accent: '#593DB0',
    onAccent: '#FFFFFF',
    errorSurface: '#FCEBEF',
    errorText: '#97263D',
    backgroundElement: '#F0EAFE',
    backgroundSelected: '#E8DFFC',
    textSecondary: '#655A75',
  },
  dark: {
    text: '#F6F0FC',
    background: '#171122',
    surface: '#20182D',
    outline: '#413552',
    accent: '#CFBDFF',
    onAccent: '#281B45',
    errorSurface: '#492634',
    errorText: '#FFC1CD',
    backgroundElement: '#2B2040',
    backgroundSelected: '#3A2A57',
    textSecondary: '#BDAFCB',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: 'system-ui',
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: 'ui-serif',
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: 'ui-rounded',
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;
