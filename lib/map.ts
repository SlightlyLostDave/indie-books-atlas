import type { ProjectionSpecification } from "mapbox-gl";
import { unprojectPlate } from "@/lib/map/plateGrid";

/**
 * The Mapbox styles the atlas styles are built from. They're rewritten at
 * runtime from the design tokens before the first frame (lib/map/style.ts),
 * so nothing here is shown as Mapbox ships it.
 */
export const BASE_STYLES = {
  dark: "mapbox/dark-v11",
  light: "mapbox/light-v11",
} as const;

/**
 * Atlas of Canada Lambert (EPSG:3978): Lambert Conformal Conic with standard
 * parallels 49°N and 77°N, centred on 95°W. Mapbox adapts the projection
 * toward the view as you zoom in, so city zooms stay north-up and unsheared.
 */
export const ATLAS_PROJECTION: ProjectionSpecification = {
  name: "lambertConformalConic",
  center: [-95, 49],
  parallels: [49, 77],
};

/**
 * The national view, framed as the approved plate frames it
 * (docs/design/directions/a-plate/app.js): a box of the plate, in plate
 * units ([x, y, width, height] as the mock's fitBox), fitted inside the map's
 * window less a margin. On desktop the box is Canada from the Yukon to
 * Newfoundland and the high Arctic's southern islands; on a phone it's the
 * populated south, clear of the title box and the sheet.
 *
 * Mapbox's fitBounds doesn't frame a conic projection well, so the camera is
 * worked out here: the box's centre (shifted for an uneven margin) back to
 * lng/lat, and the zoom from the plate's scale.
 */
const NATIONAL_BOX = {
  desktop: { x: 0, y: 150, w: 1000, h: 703, pad: { top: 30, right: 40, bottom: 34, left: 40 } },
  mobile: { x: 0, y: 330, w: 1000, h: 523, pad: { top: 60, right: 10, bottom: 12, left: 10 } },
} as const;

/**
 * Mapbox zoom at which one plate unit is one CSS px (about 5.3 km per px),
 * measured by matching the frame's grid ticks to the mock's.
 */
const ZOOM_AT_UNIT_SCALE = 3.27;

export function nationalCamera(width: number, height: number) {
  const box = width < 768 ? NATIONAL_BOX.mobile : NATIONAL_BOX.desktop;
  const { pad } = box;
  const fit = Math.max(
    0.05,
    Math.min((width - pad.left - pad.right) / box.w, (height - pad.top - pad.bottom) / box.h),
  );
  // The window's centre, in plate units: the box's centre less half the margin difference.
  const cx = box.x + box.w / 2 - (pad.left - pad.right) / 2 / fit;
  const cy = box.y + box.h / 2 - (pad.top - pad.bottom) / 2 / fit;
  return { center: unprojectPlate(cx, cy), zoom: ZOOM_AT_UNIT_SCALE + Math.log2(fit) };
}

/** Canada's outline for the land fills and the inverse mask (lib/map/boundary.ts). */
export const CANADA_BOUNDARY_URL = "/map/canada.geojson";

/** Hosted Mapbox font stacks standing in for the locked families (DESIGN.md, Type). */
export const MAP_FONTS = {
  /** Playfair Display is hosted, so names use the real family. */
  name: ["Playfair Display Bold", "Arial Unicode MS Regular"],
  nameRegular: ["Playfair Display Regular", "Arial Unicode MS Regular"],
  /** The marginal voice: water, parks and landforms. */
  italic: ["Playfair Display Italic", "Arial Unicode MS Regular"],
  /** Jost isn't hosted; Poppins is the nearest hosted geometric sans. */
  political: ["Poppins Medium", "Arial Unicode MS Regular"],
  ui: ["Poppins Regular", "Arial Unicode MS Regular"],
  /** IBM Plex Mono isn't hosted; Source Code Pro stands in for figures. */
  figures: ["Source Code Pro Medium", "Arial Unicode MS Regular"],
} as const;
