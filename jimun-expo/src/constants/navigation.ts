import type { SymbolViewProps } from 'expo-symbols';

export const appTabs = [
  { route: 'home', href: '/home', title: 'Beranda', icon: { ios: 'house', android: 'home', web: 'home' } },
  { route: 'explore', href: '/explore', title: 'Jelajah', icon: { ios: 'square.grid.2x2', android: 'grid_view', web: 'grid_view' } },
  { route: 'create', href: '/create', title: 'Buat', icon: { ios: 'plus', android: 'add', web: 'add' } },
  { route: 'activity', href: '/activity', title: 'Aktivitas', icon: { ios: 'chart.bar', android: 'bar_chart', web: 'bar_chart' } },
  { route: 'account', href: '/account', title: 'Profil', icon: { ios: 'person', android: 'person', web: 'person' } },
] as const;

export const menuIcon: SymbolViewProps['name'] = { ios: 'line.3.horizontal', android: 'menu', web: 'menu' };
export const settingsIcon: SymbolViewProps['name'] = { ios: 'gearshape', android: 'settings', web: 'settings' };
export const notificationIcon: SymbolViewProps['name'] = { ios: 'bell', android: 'notifications_none', web: 'notifications_none' };
