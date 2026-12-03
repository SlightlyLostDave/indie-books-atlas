"use client";

import type { Map as MapboxMap } from "mapbox-gl";
import { useMapView } from "@/lib/map/useMapView";

/** Bar lengths in km, shortest first: a "nice" length is always on offer. */
const LENGTHS = [0.05, 0.1, 0.25, 0.5, 1, 2, 5, 10, 25, 50, 100, 250, 500, 1000, 2000];
/** The bar's shortest length on screen; the next nice length is at most 2.5x this. */
const MIN_PX = 70;
const SEGMENTS = 4;

/** Great-circle distance in km. */
function haversine(a: { lng: number; lat: number }, b: { lng: number; lat: number }): number {
  const R = 6371;
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Km per px at the centre of the map's window, under any projection. */
function kmPerPx(map: MapboxMap): number {
  const c = map.getContainer();
  const x = c.clientWidth / 2;
  const y = c.clientHeight / 2;
  return haversine(map.unproject([x - 50, y]), map.unproject([x + 50, y])) / 100;
}

function figure(km: number, unit: "km" | "m"): string {
  const v = unit === "m" ? km * 1000 : km;
  return v.toLocaleString("en-CA", { maximumFractionDigits: 1 });
}

/**
 * The title block's segmented scale bar (DESIGN.md, Layout frames). It's
 * true at the centre of the plate and rescales as the map zooms, from
 * hundreds of kilometres at national scale to metres in a city. The conic
 * projection's scale varies away from the standard parallels, as a printed
 * plate's does; the bar says what it is at the middle of the view.
 */
export default function ScaleBar({ map }: { map: MapboxMap | null }) {
  const scale = useMapView(map, (m) => {
    const perPx = kmPerPx(m);
    if (!Number.isFinite(perPx) || perPx <= 0) return null;
    const km = LENGTHS.find((l) => l / perPx >= MIN_PX) ?? LENGTHS[LENGTHS.length - 1];
    return { km, px: km / perPx };
  });

  const s = scale ?? null;
  const unit = s && s.km < 1 ? "m" : "km";
  const seg = s ? s.px / SEGMENTS : 0;

  return (
    // The box keeps its height before the map arrives, so nothing moves when it does.
    <svg
      width="240"
      height="26"
      role="img"
      aria-label={s ? `Scale: ${figure(s.km, unit)} ${unit}` : "Scale"}
      className="mt-2.5 block overflow-visible"
    >
      {s && (
        <>
          {Array.from({ length: SEGMENTS }, (_, i) => (
            <rect
              key={i}
              x={i * seg + 0.5}
              y={4.5}
              width={seg}
              height={5}
              className={i % 2 ? "fill-bg-raised stroke-ink" : "fill-ink stroke-ink"}
              strokeWidth={1}
            />
          ))}
          <g className="fill-ink-dim font-mono text-[10px]">
            <text x={0} y={22}>
              0
            </text>
            <text x={s.px / 2} y={22} textAnchor="middle">
              {figure(s.km / 2, unit)}
            </text>
            <text x={s.px} y={22} textAnchor="middle">
              {figure(s.km, unit)} {unit}
            </text>
          </g>
        </>
      )}
    </svg>
  );
}
