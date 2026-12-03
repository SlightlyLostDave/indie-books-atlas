import type { ExpressionSpecification, LayerSpecification, SourceSpecification } from "mapbox-gl";
import { MAP_FONTS } from "@/lib/map";
import { alpha, type MapPalette } from "@/lib/map/palette";
import { SYMBOL } from "@/lib/map/symbols";
import type { StoreFeature, StoreFeatureCollection } from "@/lib/types";

/**
 * The stores on the plate: one clustered GeoJSON source (CLAUDE.md, Map
 * architecture): proportional rings for clusters and flat SDF books for
 * stores, plus a one-point source for the selected store so it stays
 * visible when its neighbours are clustered.
 */

export const STORE_SOURCE = "stores";
export const SELECTION_SOURCE = "store-selection";

export const STORE_LAYER = {
  clusters: "store-clusters",
  clusterHover: "store-cluster-hover",
  clusterCount: "store-cluster-count",
  points: "store-points",
  stack: "store-stack",
  hoverRing: "store-hover-ring",
  hover: "store-hover",
  locator: "store-selected-locator",
  selected: "store-selected",
} as const;

/** Layers a pointer can hover or click. */
export const INTERACTIVE_LAYERS = [STORE_LAYER.clusters, STORE_LAYER.points] as const;

/** A filter that matches nothing, for the hover layers at rest. */
export const NO_HOVER = ["==", ["get", "slug"], ""] as const;
export const NO_CLUSTER_HOVER = ["==", ["get", "cluster_id"], -1] as const;

/**
 * Proportional circles (the plate's legend: "circle area is proportional to
 * the count"). Clusters gather within 30px and dissolve into books at about
 * zoom 10, where a region's stores sit apart.
 */
const CLUSTER_RADIUS = 30;
const CLUSTER_MAX_ZOOM = 9;

/** A ring's radius: area grows with the count, uncapped (as the mock draws it). */
const RING_BASE = 3.5;
const RING_PER_ROOT = 2.55;
/** Counts are lettered only inside rings at least this big. */
const RING_LABEL_MIN = 10;

function ringRadius(k: number): ExpressionSpecification {
  return ["+", RING_BASE, ["*", RING_PER_ROOT * k, ["sqrt", ["get", "point_count"]]]];
}

/** The book's icon-size by zoom, scaled by `k` (zoom must stay the top-level input). */
function bookSize(k = 1): ExpressionSpecification {
  const stops = [3, 0.62, 7, 0.8, 12, 0.95, 16, 1.15];
  return ["interpolate", ["linear"], ["zoom"], ...stops.map((v, i) => (i % 2 ? +(v * k).toFixed(3) : v))];
}
const BOOK_SIZE = bookSize();

export interface StoreLayerOptions {
  /** Under 768px rings are drawn smaller (x0.62), as the mock's mobile plate. */
  compact?: boolean;
}

/** Records at each exact point, keyed "lng,lat". */
export function stackCounts(features: StoreFeature[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const f of features) {
    const key = f.geometry.coordinates.join(",");
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return counts;
}

export function storeSources(
  data: StoreFeatureCollection,
  selected: StoreFeature | null,
): Record<string, SourceSpecification> {
  return {
    [STORE_SOURCE]: {
      type: "geojson",
      data,
      cluster: true,
      clusterRadius: CLUSTER_RADIUS,
      clusterMaxZoom: CLUSTER_MAX_ZOOM,
      promoteId: "slug",
    },
    [SELECTION_SOURCE]: { type: "geojson", data: selectionData(selected) },
  };
}

export function selectionData(selected: StoreFeature | null): StoreFeatureCollection {
  return { type: "FeatureCollection", features: selected ? [selected] : [] };
}

export function storeLayers(p: MapPalette, { compact = false }: StoreLayerOptions = {}): LayerSpecification[] {
  const isCluster: ExpressionSpecification = ["has", "point_count"];
  const k = compact ? 0.62 : 1;
  const labelFrom = Math.ceil(((RING_LABEL_MIN - RING_BASE) / (RING_PER_ROOT * k)) ** 2);
  const ring = (id: string, fillAlpha: number, filter: ExpressionSpecification): LayerSpecification => ({
    id,
    type: "circle",
    source: STORE_SOURCE,
    filter,
    layout: {
      // Largest first, so a small ring is never hidden under a big one.
      "circle-sort-key": ["-", 0, ["get", "point_count"]],
    },
    paint: {
      "circle-radius": ringRadius(k),
      "circle-color": alpha(p.moss, fillAlpha),
      "circle-stroke-color": p.moss,
      "circle-stroke-width": 1.1,
    },
  });

  return [
    ring(STORE_LAYER.clusters, 0.12, isCluster),
    // Hover: the same ring, filled a step deeper.
    ring(STORE_LAYER.clusterHover, 0.25, NO_CLUSTER_HOVER as unknown as ExpressionSpecification),
    {
      id: STORE_LAYER.clusterCount,
      type: "symbol",
      source: STORE_SOURCE,
      filter: isCluster,
      layout: {
        "text-field": ["step", ["get", "point_count"], "", labelFrom, ["get", "point_count_abbreviated"]],
        "text-font": MAP_FONTS.figures as unknown as string[],
        "text-size": 11,
        "text-allow-overlap": true,
        "text-ignore-placement": true,
        "symbol-sort-key": ["-", 0, ["get", "point_count"]],
      },
      paint: { "text-color": p.ink },
    },
    {
      id: STORE_LAYER.points,
      type: "symbol",
      source: STORE_SOURCE,
      filter: ["!", isCluster],
      layout: {
        "icon-image": SYMBOL.book,
        "icon-size": BOOK_SIZE,
        "icon-allow-overlap": true,
        "icon-ignore-placement": false,
        "icon-padding": 0,
      },
      paint: {
        "icon-color": p.moss,
        "icon-halo-color": p.ground,
        "icon-halo-width": 1.5,
      },
    },
    // Two or more records at one point: a superscript count beside the book.
    {
      id: STORE_LAYER.stack,
      type: "symbol",
      source: STORE_SOURCE,
      filter: ["all", ["!", isCluster], [">", ["coalesce", ["get", "stack"], 1], 1]],
      layout: {
        "text-field": ["to-string", ["get", "stack"]],
        "text-font": MAP_FONTS.figures as unknown as string[],
        "text-size": 9.5,
        "text-anchor": "bottom-left",
        "text-offset": ["interpolate", ["linear"], ["zoom"], 3, ["literal", [0.6, -0.15]], 12, ["literal", [0.9, -0.35]]],
        "text-allow-overlap": true,
        "text-ignore-placement": true,
      },
      paint: { "text-color": p.ink, "text-halo-color": p.ground, "text-halo-width": 1 },
    },
    // Hover on a store: the book in ink inside a hairline ring, with its name.
    {
      id: STORE_LAYER.hoverRing,
      type: "symbol",
      source: STORE_SOURCE,
      filter: NO_HOVER as unknown as ExpressionSpecification,
      layout: {
        "icon-image": SYMBOL.ring,
        "icon-size": ["interpolate", ["linear"], ["zoom"], 3, 0.75, 12, 0.95],
        "icon-allow-overlap": true,
        "icon-ignore-placement": true,
      },
      paint: { "icon-color": p.ink, "icon-halo-color": p.ground, "icon-halo-width": 1 },
    },
    {
      id: STORE_LAYER.hover,
      type: "symbol",
      source: STORE_SOURCE,
      filter: NO_HOVER as unknown as ExpressionSpecification,
      layout: {
        "icon-image": SYMBOL.book,
        "icon-size": bookSize(1.15),
        "icon-allow-overlap": true,
        "icon-ignore-placement": true,
        "text-field": ["get", "name"],
        "text-font": MAP_FONTS.name as unknown as string[],
        "text-size": 13.5,
        "text-anchor": "left",
        "text-offset": [1.45, 0],
        "text-max-width": 14,
        "text-allow-overlap": true,
        "text-ignore-placement": true,
      },
      paint: {
        "icon-color": p.ink,
        "icon-halo-color": p.ground,
        "icon-halo-width": 1.5,
        "text-color": p.ink,
        "text-halo-color": p.ground,
        "text-halo-width": 1.5,
      },
    },
    // Selected: the book turns amber and scales up, the one amber on the
    // plate (DESIGN.md, principle 4). Its own source, so it shows above a
    // ring at any zoom. Its name is the callout (SelectionCallout).
    selectedLayer(p, bookSize(1.75)),
  ];
}

function selectedLayer(p: MapPalette, size: ExpressionSpecification | number): LayerSpecification {
  return {
    id: STORE_LAYER.selected,
    type: "symbol",
    source: SELECTION_SOURCE,
    layout: {
      "icon-image": SYMBOL.book,
      "icon-size": size,
      "icon-allow-overlap": true,
      "icon-ignore-placement": true,
    },
    paint: {
      "icon-color": p.amber,
      "icon-halo-color": p.ground,
      "icon-halo-width": 2,
    },
  };
}

/** The located point on a store page: the amber book inside the locator ring. */
export function locationLayers(p: MapPalette): LayerSpecification[] {
  return [
    {
      id: STORE_LAYER.locator,
      type: "symbol",
      source: SELECTION_SOURCE,
      layout: {
        "icon-image": SYMBOL.locator,
        "icon-size": 1.05,
        "icon-allow-overlap": true,
        "icon-ignore-placement": true,
      },
      paint: { "icon-color": p.amber, "icon-halo-color": p.ground, "icon-halo-width": 1.5 },
    },
    selectedLayer(p, 1.35),
  ];
}
