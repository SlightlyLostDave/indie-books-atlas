import { useEffect, useRef, useState } from "react";
import type { Map as MapboxMap } from "mapbox-gl";

/**
 * Something read from the map's camera (the frame's ticks, the scale, the
 * callout's position), kept current as the map moves. The read runs at most
 * once per animation frame, so a drag or a fly-to costs one React update a
 * frame. `key` re-reads when something other than the camera changes.
 */
export function useMapView<T>(map: MapboxMap | null, read: (map: MapboxMap) => T, key?: unknown): T | null {
  const [view, setView] = useState<T | null>(null);
  const readRef = useRef(read);
  useEffect(() => {
    readRef.current = read;
  });

  useEffect(() => {
    if (!map) return;
    let raf = 0;
    const schedule = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        setView(readRef.current(map));
      });
    };
    schedule();
    map.on("move", schedule);
    map.on("resize", schedule);
    return () => {
      map.off("move", schedule);
      map.off("resize", schedule);
      cancelAnimationFrame(raf);
    };
  }, [map, key]);

  return map ? view : null;
}
