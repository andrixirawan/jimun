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
