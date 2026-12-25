export const appTabs = [
  { route: 'home', href: '/home', title: 'Beranda', icon: 'home-5-line', selectedIcon: 'home-5-fill' },
  { route: 'attendance', href: '/attendance', title: 'Absensi', icon: 'map-pin-time-line', selectedIcon: 'map-pin-time-fill' },
  { route: 'gallery', href: '/gallery', title: 'Galeri', icon: 'gallery-line', selectedIcon: 'gallery-fill' },
  { route: 'account', href: '/account', title: 'Profil', icon: 'user-3-line', selectedIcon: 'user-3-fill' },
] as const;

export const menuIcon = 'menu-2-line';
export const settingsIcon = 'settings-3-line';
export const notificationIcon = 'notification-3-line';
