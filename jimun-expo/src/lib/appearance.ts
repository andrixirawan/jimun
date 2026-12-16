import * as SecureStore from 'expo-secure-store';
import { Uniwind } from 'uniwind';

export const appearances = [
  { value: 'system', label: 'Ikuti sistem' },
  { value: 'light', label: 'Terang' },
  { value: 'dark', label: 'Gelap' },
] as const;

type Appearance = (typeof appearances)[number]['value'];
const key = 'jimun.appearance';
let changed = false;
let pendingWrite = Promise.resolve();

export async function restoreAppearance() {
  try {
    const value = process.env.EXPO_OS === 'web' ? localStorage.getItem(key) : await SecureStore.getItemAsync(key);
    if (!changed && (value === 'system' || value === 'light' || value === 'dark')) Uniwind.setTheme(value);
  } catch {
    // Theme still follows the system if preferences storage is unavailable.
  }
}

export function setAppearance(value: Appearance) {
  changed = true;
  Uniwind.setTheme(value);
  pendingWrite = pendingWrite.catch(() => undefined).then(async () => {
    if (process.env.EXPO_OS === 'web') {
      localStorage.setItem(key, value);
    } else {
      await SecureStore.setItemAsync(key, value);
    }
  });
  return pendingWrite;
}
