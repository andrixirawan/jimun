import type { AttendanceSite } from './attendance';

type Point = Pick<AttendanceSite, 'latitude' | 'longitude'>;
type Offset = { x: number; y: number };
export const mapTileSize = 256;

function wrapLongitude(delta: number) {
  return ((delta + 0.5) % 1 + 1) % 1 - 0.5;
}

function project({ latitude, longitude }: Point) {
  const radians = Math.max(-85.05112878, Math.min(85.05112878, latitude)) * Math.PI / 180;
  return {
    x: (longitude + 180) / 360,
    y: Math.max(0, Math.min(1, (1 - Math.asinh(Math.tan(radians)) / Math.PI) / 2)),
    radians,
  };
}

export function attendanceMapLayout(
  site: AttendanceSite | undefined,
  position: Point | undefined,
  width: number,
  height: number,
  offset: Offset,
  focusOnUser: boolean,
) {
  const target = project(site ?? { latitude: -2.5, longitude: 118 });
  const user = position && project(position);
  const dx = user ? wrapLongitude(user.x - target.x) : 0;
  const dy = user ? user.y - target.y : 0;
  const radius = site ? site.radius / (40_075_017 * Math.cos(target.radians)) : 0;
  const span = Math.max(Math.abs(dx), Math.abs(dy), radius);
  const zoom = site ? Math.max(0, Math.min(19, Math.floor(Math.log2(Math.min(width, height) / (3 * span * mapTileSize))))) : 3;
  const columns = 2 ** zoom;
  const worldSize = columns * mapTileSize;
  const center = focusOnUser && user ? user : target;
  const left = center.x * worldSize - width / 2 - wrapLongitude(offset.x / worldSize) * worldSize;
  const top = Math.max(0, Math.min(Math.max(0, worldSize - height), center.y * worldSize - height / 2 - offset.y));
  const centerX = (left + width / 2) / worldSize;
  const screenPoint = (point: Offset) => ({
    x: width / 2 + wrapLongitude(point.x - centerX) * worldSize,
    y: point.y * worldSize - top,
  });
  const tiles: { key: string; path: string; left: number; top: number }[] = [];

  for (let row = Math.max(0, Math.floor(top / mapTileSize)); row < Math.min(columns, Math.ceil((top + height) / mapTileSize)); row++) {
    for (let column = Math.floor(left / mapTileSize); column < Math.ceil((left + width) / mapTileSize); column++) {
      const wrappedColumn = (column % columns + columns) % columns;
      tiles.push({
        key: `${zoom}/${column}/${row}`,
        path: `${zoom}/${wrappedColumn}/${row}.png`,
        left: Math.round(column * mapTileSize - left),
        top: Math.round(row * mapTileSize - top),
      });
    }
  }

  return {
    tiles,
    diameter: 2 * radius * worldSize,
    site: screenPoint(target),
    position: user && screenPoint(user),
    offset: { x: center.x * worldSize - width / 2 - left, y: center.y * worldSize - height / 2 - top },
  };
}
