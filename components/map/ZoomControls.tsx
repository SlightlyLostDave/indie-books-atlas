"use client";

import type { Map as MapboxMap } from "mapbox-gl";
import { motionMs } from "@/lib/motion";

const buttonClass =
  "grid size-7.5 place-items-center font-sans text-lg leading-none text-ink transition-colors duration-(--dur-quick) hover:bg-bg-step disabled:text-ink-faint disabled:hover:bg-transparent focus-visible:-outline-offset-2";

/**
 * The plate's zoom buttons: two squares under the theme control, in the
 * frame's hairline (DESIGN.md, Shape). Desktop only; on a phone the map
 * pinches. With reduced motion the zoom jumps.
 */
export default function ZoomControls({ map }: { map: MapboxMap | null }) {
  const zoom = (by: 1 | -1) => {
    if (!map) return;
    const options = motionMs("--dur-move") === 0 ? { duration: 0 } : undefined;
    if (by > 0) map.zoomIn(options);
    else map.zoomOut(options);
  };

  return (
    <div role="group" aria-label="Zoom" className="hidden flex-col border border-line-strong bg-bg-raised md:flex">
      <button type="button" aria-label="Zoom in" disabled={!map} onClick={() => zoom(1)} className={buttonClass}>
        +
      </button>
      <button
        type="button"
        aria-label="Zoom out"
        disabled={!map}
        onClick={() => zoom(-1)}
        className={`${buttonClass} border-t border-line-strong`}
      >
        −
      </button>
    </div>
  );
}
