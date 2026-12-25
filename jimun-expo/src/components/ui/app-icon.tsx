import createIconSet from '@expo/vector-icons/createIconSet';
import type { ComponentProps } from 'react';

// Code points from the Remix Icon font distributed by remixicon.
const glyphs = {
  'home-5-line': 0xEE1F,
  'home-5-fill': 0xEE1E,
  'compass-3-line': 0xEBBE,
  'compass-3-fill': 0xEBBD,
  'bar-chart-box-line': 0xEA98,
  'bar-chart-box-fill': 0xEA97,
  'user-3-line': 0xF256,
  'user-3-fill': 0xF255,
  'menu-2-line': 0xEF32,
  'settings-3-line': 0xF0E6,
  'notification-3-line': 0xEF94,
  'close-line': 0xEB99,
  'arrow-left-line': 0xEA60,
  'arrow-right-s-line': 0xEA6E,
  'lock-line': 0xEECE,
  'mail-line': 0xEEF6,
  'phone-line': 0xEFEC,
  'logout-box-r-line': 0xEEDA,
  'checkbox-circle-fill': 0xEB80,
  'check-line': 0xEB7B,
  'sun-line': 0xF1BF,
  'moon-line': 0xEF75,
  'computer-line': 0xEBCA,
  'arrow-right-line': 0xEA6C,
  'trophy-line': 0xF22F,
  'time-line': 0xF20F,
  'play-fill': 0xF00A,
  'pause-fill': 0xEFD7,
  'arrow-go-back-line': 0xEA58,
  'eraser-line': 0xEC9F,
  'pencil-line': 0xEFE0,
  'lightbulb-flash-line': 0xEEA8,
  'gps-line': 0xEDDB,
  'map-pin-2-line': 0xEF0A,
  'map-pin-time-line': 0xEF18,
  'radar-line': 0xF04C,
  'shield-check-line': 0xF100,
  'download-2-line': 0xEC54,
  'camera-3-line': 0xEB2D,
  'camera-switch-line': 0xEB35,
  'gallery-line': 0xEDA5,
  'delete-bin-6-line': 0xEC26,
  'zoom-in-line': 0xF2DB,
  'zoom-out-line': 0xF2DD,
};

const RemixIcon = createIconSet(glyphs, 'RemixIcon', require('remixicon/fonts/remixicon.ttf'));
export type AppIconName = keyof typeof glyphs;

export function AppIcon(props: ComponentProps<typeof RemixIcon>) {
  return <RemixIcon {...props} accessible={false} importantForAccessibility="no" allowFontScaling={false} />;
}
