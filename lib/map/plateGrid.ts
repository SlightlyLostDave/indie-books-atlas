/**
 * Plate 1's grid: ten lettered columns (A–J) and eight numbered rows (1–8)
 * laid over Canada, fixed to the geography the way an atlas plate's grid is.
 * Every store has a grid reference (L'Euguélionne is H7), shown in the frame,
 * the map callout and the store entry.
 *
 * The grid is drawn on Atlas of Canada Lambert (standard parallels 49°N and
 * 77°N, central meridian 95°W) over Canada's extent, with the same constants
 * as the approved mock (docs/design/directions/_shared/geo.js), so the app's
 * references match it. It's computed here, not read from Mapbox, because
 * Mapbox eases its conic toward Mercator as you zoom in.
 */

const PROJ = {
  n: 0.9007450595160099,
  F: 1.7668328336294319,
  rho0: 0.728351515292265,
  lon0: -95,
  minX: -0.3656195622957823,
  minY: -0.5997908526181089,
  S: 1195.2885232174626,
} as const;

/** The plate's extent in projected units. */
const PLATE_W = 1000;
const PLATE_H = 853;

export const GRID_COLUMNS = "ABCDEFGHIJ";
export const GRID_ROWS = 8;

const RAD = Math.PI / 180;

/** A point on the plate, in projected units from its top-left corner. */
export function projectPlate(lng: number, lat: number): [number, number] {
  const rho = PROJ.F / Math.pow(Math.tan(Math.PI / 4 + (lat * RAD) / 2), PROJ.n);
  const t = PROJ.n * (lng - PROJ.lon0) * RAD;
  const x = rho * Math.sin(t);
  const y = -(PROJ.rho0 - rho * Math.cos(t));
  return [(x - PROJ.minX) * PROJ.S, (y - PROJ.minY) * PROJ.S];
}

/** The inverse of projectPlate: a plate point back to [lng, lat]. */
export function unprojectPlate(px: number, py: number): [number, number] {
  const x = px / PROJ.S + PROJ.minX;
  const y = PROJ.rho0 + (py / PROJ.S + PROJ.minY);
  const rho = Math.sign(PROJ.n) * Math.hypot(x, y);
  const lng = PROJ.lon0 + Math.atan2(x, y) / PROJ.n / RAD;
  const lat = (2 * Math.atan(Math.pow(PROJ.F / rho, 1 / PROJ.n)) - Math.PI / 2) / RAD;
  return [lng, lat];
}

/**
 * A point as fractional grid units: column 0 is A, row 0 is 1. Values
 * outside 0–10 and 0–8 are off the plate's grid.
 */
export function gridPosition(lng: number, lat: number): [number, number] {
  const [x, y] = projectPlate(lng, lat);
  return [x / (PLATE_W / GRID_COLUMNS.length), y / (PLATE_H / GRID_ROWS)];
}

export interface GridRef {
  col: number;
  row: number;
  /** e.g. "H7". */
  label: string;
}

/** The grid square a point falls in, clamped to the plate (as in the mock). */
export function gridRef(lng: number, lat: number): GridRef {
  const [c, r] = gridPosition(lng, lat);
  const col = Math.max(0, Math.min(GRID_COLUMNS.length - 1, Math.floor(c)));
  const row = Math.max(0, Math.min(GRID_ROWS - 1, Math.floor(r)));
  return { col, row, label: `${GRID_COLUMNS[col]}${row + 1}` };
}
