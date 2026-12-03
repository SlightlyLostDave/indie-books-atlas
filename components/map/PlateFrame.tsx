"use client";

import { useRef } from "react";
import type { Map as MapboxMap } from "mapbox-gl";
import { formatDegree, graticuleStep } from "@/lib/map/graticule";
import { GRID_COLUMNS, GRID_ROWS, gridPosition, type GridRef } from "@/lib/map/plateGrid";
import { useMapView } from "@/lib/map/useMapView";

interface PlateFrameProps {
  map: MapboxMap | null;
  /** The selected store's grid square: its letter and number light up. */
  selected: GridRef | null;
}

/** Sample spacing along each edge, in px. */
const SAMPLE = 6;
/** Degree labels keep clear of the corners by this much (as in the mock). */
const CORNER = 20;
const TICK = 5;

interface Mark {
  /** Position along the edge, in px from its start. */
  at: number;
  /** Grid index (a column or row), or the degree value. */
  index: number;
  label: string;
}

interface EdgeMarks {
  ticks: number[];
  labels: Mark[];
}

interface FrameView {
  /** The map's window (inside the inner neatline), in the overlay's px. */
  left: number;
  top: number;
  width: number;
  height: number;
  /** The overlay's own size. */
  boxWidth: number;
  boxHeight: number;
  /** Where the outer neatline sits, from the overlay's edge. */
  inset: number;
  top_: EdgeMarks;
  left_: EdgeMarks;
  bottom_: EdgeMarks;
  right_: EdgeMarks;
}

/** Sample a value along an edge (`len` px long), skipping points off the map's domain. */
function sample(len: number, valueAt: (t: number) => number) {
  const out: { t: number; v: number }[] = [];
  for (let t = 0; ; t += SAMPLE) {
    const at = Math.min(t, len);
    const v = valueAt(at);
    if (Number.isFinite(v)) out.push({ t: at, v });
    if (at === len) break;
  }
  return out;
}

/** Where the sampled value crosses `target`, by linear interpolation. */
function crossings(samples: { t: number; v: number }[], targets: number[]) {
  const hits: { at: number; target: number }[] = [];
  for (let i = 1; i < samples.length; i++) {
    const a = samples[i - 1];
    const b = samples[i];
    const lo = Math.min(a.v, b.v);
    const hi = Math.max(a.v, b.v);
    for (const target of targets) {
      if (target > lo && target <= hi && b.v !== a.v) {
        hits.push({ at: a.t + ((target - a.v) * (b.t - a.t)) / (b.v - a.v), target });
      }
    }
  }
  return hits;
}

/**
 * Grid marks along one edge: a tick where each column (or row) boundary
 * meets it, and the letter (or number) at the middle of each square. In a
 * city one square spans the view, so its label sits mid-edge instead.
 */
function gridMarks(len: number, valueAt: (t: number) => number, count: number, label: (i: number) => string): EdgeMarks {
  const s = sample(len, valueAt);
  const ticks = crossings(
    s,
    Array.from({ length: count + 1 }, (_, i) => i),
  ).map((h) => h.at);
  let labels = crossings(
    s,
    Array.from({ length: count }, (_, i) => i + 0.5),
  )
    .filter((h) => h.at > 6 && h.at < len - 6)
    .map((h) => ({ at: h.at, index: h.target - 0.5, label: label(h.target - 0.5) }));
  if (labels.length === 0 && s.length > 0) {
    const mid = s[Math.floor(s.length / 2)];
    const i = Math.floor(mid.v);
    if (i >= 0 && i < count) labels = [{ at: len / 2, index: i, label: label(i) }];
  }
  return { ticks, labels };
}

/** Degree marks along one edge, at multiples of the graticule step. */
function degreeMarks(len: number, valueAt: (t: number) => number, step: number, axis: "lng" | "lat"): EdgeMarks {
  const s = sample(len, valueAt);
  if (s.length < 2) return { ticks: [], labels: [] };
  const lo = Math.min(...s.map((p) => p.v));
  const hi = Math.max(...s.map((p) => p.v));
  const targets: number[] = [];
  for (let k = Math.ceil(lo / step); k * step <= hi; k++) targets.push(k * step);
  const hits = crossings(s, targets).filter((h) => h.at > CORNER && h.at < len - CORNER);
  return {
    ticks: hits.map((h) => h.at),
    labels: hits.map((h) => {
      // Round to the nearest second so float drift never prints 59′.
      const value = Math.round(h.target * 3600) / 3600;
      return { at: h.at, index: value, label: formatDegree(value, axis) };
    }),
  };
}

function cssPx(name: string): number {
  return parseFloat(getComputedStyle(document.documentElement).getPropertyValue(name)) || 0;
}

/**
 * The plate's margin band, drawn from the map's camera (DESIGN.md, Layout
 * frames): plate grid letters along the top and numbers down the left, fixed
 * to the geography, and graticule degrees along the bottom and right where
 * the meridians and parallels meet the frame. Everything slides with a pan
 * and rescales with a zoom. The neatlines themselves are Plate's.
 *
 * Desktop only: under 768px the plate has a single thin neatline and no band.
 */
export default function PlateFrame({ map, selected }: PlateFrameProps) {
  const svgRef = useRef<SVGSVGElement>(null);

  const view = useMapView<FrameView | null>(map, (m) => {
    const svg = svgRef.current;
    if (!svg || cssPx("--plate-band") === 0) return null;
    const box = svg.getBoundingClientRect();
    const c = m.getContainer().getBoundingClientRect();
    const width = c.width;
    const height = c.height;
    if (width === 0 || height === 0) return null;
    const col = (x: number, y: number) => {
      const p = m.unproject([x, y]);
      return gridPosition(p.lng, p.lat);
    };
    const step = graticuleStep(m);
    return {
      left: c.left - box.left,
      top: c.top - box.top,
      width,
      height,
      boxWidth: box.width,
      boxHeight: box.height,
      inset: cssPx("--plate-inset"),
      top_: gridMarks(width, (x) => col(x, 0)[0], GRID_COLUMNS.length, (i) => GRID_COLUMNS[i]),
      left_: gridMarks(height, (y) => col(0, y)[1], GRID_ROWS, (i) => String(i + 1)),
      bottom_: degreeMarks(width, (x) => m.unproject([x, height]).lng, step, "lng"),
      right_: degreeMarks(height, (y) => m.unproject([width, y]).lat, step, "lat"),
    };
  });

  const v = view;
  // Band centres: between the outer neatline and the map's window.
  const topMid = v ? (v.inset + v.top) / 2 : 0;
  const leftMid = v ? (v.inset + v.left) / 2 : 0;
  const bottomEdge = v ? v.top + v.height : 0;
  const rightEdge = v ? v.left + v.width : 0;
  const bottomMid = v ? (bottomEdge + v.boxHeight - v.inset) / 2 : 0;
  const rightMid = v ? (rightEdge + v.boxWidth - v.inset) / 2 : 0;

  return (
    <svg
      ref={svgRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-10 hidden h-full w-full md:block"
    >
      {v && (
        <>
          <g className="stroke-ink-faint" strokeWidth={1} shapeRendering="crispEdges">
            {v.top_.ticks.map((x) => (
              <line key={`t${x}`} x1={v.left + x} x2={v.left + x} y1={v.top} y2={v.top - TICK} />
            ))}
            {v.left_.ticks.map((y) => (
              <line key={`l${y}`} x1={v.left} x2={v.left - TICK} y1={v.top + y} y2={v.top + y} />
            ))}
            {v.bottom_.ticks.map((x) => (
              <line key={`b${x}`} x1={v.left + x} x2={v.left + x} y1={bottomEdge} y2={bottomEdge + TICK} />
            ))}
            {v.right_.ticks.map((y) => (
              <line key={`r${y}`} x1={rightEdge} x2={rightEdge + TICK} y1={v.top + y} y2={v.top + y} />
            ))}
          </g>

          {/* Grid letters and numbers, in the political face. */}
          <g className="font-sans text-[10.5px] font-medium" textAnchor="middle" dominantBaseline="central">
            {v.top_.labels.map((m) => (
              <text
                key={`tl${m.index}`}
                x={v.left + m.at}
                y={topMid}
                className={selected?.col === m.index ? "fill-amber font-semibold" : "fill-ink-dim"}
              >
                {m.label}
              </text>
            ))}
            {v.left_.labels.map((m) => (
              <text
                key={`ll${m.index}`}
                x={leftMid}
                y={v.top + m.at}
                className={selected?.row === m.index ? "fill-amber font-semibold" : "fill-ink-dim"}
              >
                {m.label}
              </text>
            ))}
          </g>

          {/* Degrees, as figures. */}
          <g className="fill-ink-quiet font-mono text-[10px]" textAnchor="middle" dominantBaseline="central">
            {v.bottom_.labels.map((m) => (
              <text key={`bl${m.index}`} x={v.left + m.at} y={bottomMid}>
                {m.label}
              </text>
            ))}
            {v.right_.labels.map((m) => (
              <text key={`rl${m.index}`} transform={`translate(${rightMid} ${v.top + m.at}) rotate(90)`}>
                {m.label}
              </text>
            ))}
          </g>
        </>
      )}
    </svg>
  );
}
