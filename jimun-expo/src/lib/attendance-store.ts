import { attendanceRecord, attendanceSite, type AttendanceRecord, type AttendanceSite } from './attendance';
import storage from './attendance-kv';

const siteKey = 'jimun.attendance.site';
const recordKey = (userId: number) => `jimun.attendance.last.${userId}`;

export function attendanceSiteQuery() {
  return { queryKey: [siteKey], queryFn: loadAttendanceSite, networkMode: 'always' } as const;
}

async function loadAttendanceSite() {
  const stored = await storage.getItem(siteKey);
  return stored === null ? null : attendanceSite.parse(JSON.parse(stored));
}

export async function saveAttendanceSite(site: AttendanceSite) {
  const valid = attendanceSite.parse(site);
  await storage.setItem(siteKey, JSON.stringify(valid));
  return valid;
}

export async function loadAttendanceRecord(userId: number) {
  const stored = await storage.getItem(recordKey(userId));
  return stored === null ? null : attendanceRecord.parse(JSON.parse(stored));
}

export async function saveAttendanceRecord(userId: number, record: AttendanceRecord) {
  await storage.setItem(recordKey(userId), JSON.stringify(attendanceRecord.parse(record)));
}
