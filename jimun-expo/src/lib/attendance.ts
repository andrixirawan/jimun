import { z } from 'zod';

export const coordinates = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
});

export const attendanceSite = coordinates.extend({
  name: z.string().trim().min(1).max(60),
  radius: z.number().int().min(25).max(5000),
});

export type AttendanceSite = z.infer<typeof attendanceSite>;

type Position = z.infer<typeof coordinates> & { accuracy: number | null };

export function checkAttendance(site: AttendanceSite, position: Position) {
  const radians = Math.PI / 180;
  const lat = (position.latitude - site.latitude) * radians;
  const lng = (position.longitude - site.longitude) * radians;
  const coverage = Math.sin(lat / 2) ** 2 + Math.cos(site.latitude * radians)
    * Math.cos(position.latitude * radians) * Math.sin(lng / 2) ** 2;
  const distance = 2 * 6_371_000 * Math.asin(Math.sqrt(Math.min(1, coverage)));
  const accuracy = position.accuracy !== null && Number.isFinite(position.accuracy) && position.accuracy >= 0
    ? position.accuracy : null;
  const status = accuracy === null ? 'uncertain'
    : distance + accuracy <= site.radius ? 'inside'
    : distance - accuracy > site.radius ? 'outside' : 'uncertain';
  return { distance, accuracy, status } as const;
}

export const attendanceRecord = z.object({
  site: z.string(),
  time: z.number().int().nonnegative(),
  distance: z.number().nonnegative(),
});

export type AttendanceRecord = z.infer<typeof attendanceRecord>;

export function formatDistance(meters: number) {
  return meters >= 1000 ? `${(meters / 1000).toLocaleString('id-ID', { maximumFractionDigits: 1 })} km` : `${Math.round(meters)} m`;
}

export function attendanceMapLayout(
  site: AttendanceSite | undefined,
  center: z.infer<typeof coordinates> | undefined,
  width: number,
  height: number,
) {
  const x = width / 2;
  const y = height / 2;
  const available = Math.max(1, Math.min(width, height));
  if (!site) return { x, y, diameter: 0 };
  if (!center) return { x, y, diameter: available * 0.55 };

  const latitude = (site.latitude - center.latitude) * 111_195;
  const longitudeDelta = (site.longitude - center.longitude + 540) % 360 - 180;
  const longitude = longitudeDelta * 111_195 * Math.cos((site.latitude + center.latitude) * Math.PI / 360);
  const scale = available * 0.34 / (Math.hypot(latitude, longitude) + site.radius);
  return {
    x: x + longitude * scale,
    y: y - latitude * scale,
    diameter: Math.max(4, site.radius * scale * 2),
  };
}
