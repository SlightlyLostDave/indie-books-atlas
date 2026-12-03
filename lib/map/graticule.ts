import type { LayerSpecification, Map as MapboxMap } from "mapbox-gl";
import type { MapPalette } from "@/lib/map/palette";

/**
 * The plate's graticule: meridians and parallels drawn on the map, labelled
 * where they meet the frame (components/map/PlateFrame.tsx). The spacing
 * follows the zoom, from 10° at national scale down to a minute in a city,
 * and the map and the frame use the same step so every labelled tick meets
 * a line.
 */

export const GRATICULE_SOURCE = "atlas-graticule";

/** Candidate spacings in degrees, coarsest first. */
const STEPS = [10, 5, 2, 1, 1 / 2, 1 / 4, 1 / 6, 1 / 12, 1 / 30, 1 / 60];

/** Fewest lines the bottom edge should cross. */
const MIN_LINES = 3;

/** Longitude span along the bottom edge of the map's container. */
function bottomSpan(map: MapboxMap): number {
  const c = map.getContainer();
  const h = c.clientHeight;
  const a = map.unproject([0, h]);
  const b = map.unproject([c.clientWidth, h]);
  return Math.abs(b.lng - a.lng);
}

/** The graticule spacing for the current view, in degrees. */
export function graticuleStep(map: MapboxMap): number {
  const span = bottomSpan(map);
  return STEPS.find((s) => span / s >= MIN_LINES) ?? STEPS[STEPS.length - 1];
}

/** A graticule value as an atlas prints it: "110°W", "45°30′N". */
export function formatDegree(value: number, axis: "lng" | "lat"): string {
  const hemi = axis === "lng" ? (value < 0 ? "W" : "E") : value < 0 ? "S" : "N";
  const abs = Math.abs(value);
  let deg = Math.floor(abs + 1e-9);
  let min = Math.round((abs - deg) * 60);
  if (min === 60) {
    deg += 1;
    min = 0;
  }
  return `${deg}°${min ? `${String(min).padStart(2, "0")}′` : ""}${hemi}`;
}

/** Bounds of what the container shows, from a 5x5 sample (the conic's getBounds is loose). */
function viewBounds(map: MapboxMap) {
  const c = map.getContainer();
  let west = Infinity;
  let east = -Infinity;
  let south = Infinity;
  let north = -Infinity;
  for (let i = 0; i <= 4; i++) {
    for (let j = 0; j <= 4; j++) {
      const p = map.unproject([(c.clientWidth * i) / 4, (c.clientHeight * j) / 4]);
      west = Math.min(west, p.lng);
      east = Math.max(east, p.lng);
      south = Math.min(south, p.lat);
      north = Math.max(north, p.lat);
    }
  }
  return { west, east, south, north };
}

type Line = GeoJSON.Feature<GeoJSON.LineString, { kind: "lng" | "lat"; value: number }>;

function lines(step: number, west: number, east: number, south: number, north: number): GeoJSON.FeatureCollection {
  const features: Line[] = [];
  const latStep = Math.min(0.5, (north - south) / 40);
  const lngStep = Math.min(1, (east - west) / 60);
  for (let v = Math.ceil(west / step) * step; v <= east + 1e-9; v += step) {
    const coordinates: [number, number][] = [];
    for (let lat = south; lat <= north + 1e-9; lat += latStep) coordinates.push([v, lat]);
    features.push({ type: "Feature", properties: { kind: "lng", value: v }, geometry: { type: "LineString", coordinates } });
  }
  for (let v = Math.ceil(south / step) * step; v <= north + 1e-9; v += step) {
    const coordinates: [number, number][] = [];
    for (let lng = west; lng <= east + 1e-9; lng += lngStep) coordinates.push([lng, v]);
    features.push({ type: "Feature", properties: { kind: "lat", value: v }, geometry: { type: "LineString", coordinates } });
  }
  return { type: "FeatureCollection", features };
}

/** The national graticule (10°), before the map exists. */
export function nationalGraticule(): GeoJSON.FeatureCollection {
  return lines(10, -180, -10, 30, 85);
}

/**
 * The graticule for the map's view, and a key that changes only when the
 * lines would. Coarse steps cover North America once; fine steps cover the
 * view plus a margin, so a pan doesn't run off the end of them.
 */
export function graticuleFor(map: MapboxMap | null): { key: string; data: GeoJSON.FeatureCollection } {
  if (!map) return { key: "10", data: nationalGraticule() };
  const step = graticuleStep(map);
  if (step >= 1) return { key: String(step), data: lines(step, -180, -10, 30, 85) };
  const b = viewBounds(map);
  // A view's width either side, so an ordinary pan stays inside the lines.
  const padLng = Math.max(2 * step, b.east - b.west);
  const padLat = Math.max(2 * step, b.north - b.south);
  // Snapped to a coarse multiple so small pans keep the same key (no setData).
  const unit = step * 4;
  const snap = (v: number, dir: 1 | -1) => (dir < 0 ? Math.floor(v / unit) : Math.ceil(v / unit)) * unit;
  const west = snap(b.west - padLng, -1);
  const east = snap(b.east + padLng, 1);
  const south = Math.max(-85, snap(b.south - padLat, -1));
  const north = Math.min(85, snap(b.north + padLat, 1));
  return { key: `${step}:${west}:${east}:${south}:${north}`, data: lines(step, west, east, south, north) };
}

/** The graticule as a hairline under the labels, in the rule colour. */
export function graticuleLayers(p: MapPalette): LayerSpecification[] {
  return [
    {
      id: "atlas-graticule",
      type: "line",
      source: GRATICULE_SOURCE,
      paint: { "line-color": p.graticule, "line-width": 0.7 },
    },
  ];
}
