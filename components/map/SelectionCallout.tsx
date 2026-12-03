"use client";

import type { Map as MapboxMap } from "mapbox-gl";
import type { GridRef } from "@/lib/map/plateGrid";
import { useMapView } from "@/lib/map/useMapView";
import type { StoreFeature } from "@/lib/types";

interface SelectionCalloutProps {
  map: MapboxMap | null;
  selected: StoreFeature | null;
  gridRef: GridRef | null;
  /** Records at the selected store's exact point, itself included. */
  stack: number;
}

/** Room the callout needs beside the point before it flips or centres. */
const ROOM = 250;

/**
 * The selected store's callout, as an atlas letters a located place: a
 * hairline leader from the amber book (a map layer, lib/map/storeLayers.ts)
 * to the name in the marginal italic, with its grid reference and record
 * count as figures underneath. It sets to the right, flips left near the
 * edge, and sits above the point when neither side has room.
 *
 * Drawn over the map in the page's own fonts (Mapbox can only offer stand-ins
 * for Plex Mono). Hidden from assistive tech: the entry in the panel says
 * the same and more.
 */
export default function SelectionCallout({ map, selected, gridRef, stack }: SelectionCalloutProps) {
  const point = useMapView(
    map,
    (m) => {
      if (!selected) return null;
      const c = m.getContainer();
      const p = m.project(selected.geometry.coordinates);
      return { x: p.x, y: p.y, width: c.clientWidth, height: c.clientHeight };
    },
    selected?.properties.slug ?? null,
  );

  if (!selected || !point) return null;
  const { x, y, width, height } = point;
  if (x < 0 || y < 0 || x > width || y > height) return null;

  const name = selected.properties.name;
  const sub = [gridRef?.label, stack > 1 ? `${stack} records at this point` : null].filter(Boolean).join(" · ");
  const right = width - x;
  const halo = { paintOrder: "stroke", stroke: "var(--map-land)", strokeWidth: 3, strokeLinejoin: "round" } as const;

  let leader: string;
  let nameAt: { x: number; y: number; anchor: "start" | "end" | "middle" };
  let subAt: { x: number; y: number };
  if (right < ROOM && x < ROOM) {
    leader = `M${x} ${y - 11}V${y - 30}`;
    nameAt = { x, y: y - 52, anchor: "middle" };
    subAt = { x, y: y - 37 };
  } else {
    const dx = right < ROOM ? -1 : 1;
    const lx = x + dx * 30;
    const ly = y - 30;
    leader = `M${x + dx * 8} ${y - 7}L${lx} ${ly}H${lx + dx * 10}`;
    nameAt = { x: lx + dx * 14, y: ly + 5, anchor: dx < 0 ? "end" : "start" };
    subAt = { x: lx + dx * 14, y: ly + 21 };
  }

  return (
    <svg aria-hidden="true" className="pointer-events-none absolute inset-0 z-[1] h-full w-full overflow-hidden">
      <path d={leader} fill="none" strokeWidth={1} className="stroke-ink" />
      <text
        x={nameAt.x}
        y={nameAt.y}
        textAnchor={nameAt.anchor}
        style={halo}
        className="fill-ink font-display text-base font-medium italic"
      >
        {name}
      </text>
      {sub && (
        <text
          x={subAt.x}
          y={subAt.y}
          textAnchor={nameAt.anchor}
          style={halo}
          className="fill-ink-dim font-mono text-[10.5px]"
        >
          {sub}
        </text>
      )}
    </svg>
  );
}
