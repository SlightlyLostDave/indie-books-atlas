import type { ReactNode } from "react";
import type { Map as MapboxMap } from "mapbox-gl";
import ThemeToggle from "@/components/layout/ThemeToggle";
import PlateFrame from "@/components/map/PlateFrame";
import ScaleBar from "@/components/map/ScaleBar";
import ZoomControls from "@/components/map/ZoomControls";
import { formatSyncDate } from "@/lib/format";
import type { GridRef } from "@/lib/map/plateGrid";

interface PlateProps {
  /** The map itself. It fills the inner neatline. */
  map: ReactNode;
  /** Drawn over the map, inside the inner neatline (the selection callout). */
  mapOverlay?: ReactNode;
  /** The index panel: a right column on desktop, a bottom sheet on mobile. */
  panel: ReactNode;
  /** Stores on the map (they have a point). */
  storeCount: number;
  /** Every public store, mapped or not; `null` when it isn't known. */
  recordedCount?: number | null;
  /** How many stores pass the index's filters, or `null` with no filter set. */
  shownCount?: number | null;
  /** The store layer didn't load: say so, never "0 stores mapped". */
  failed?: boolean;
  /** The page is still loading (app/loading.tsx): no count yet. */
  pending?: boolean;
  /** The last data sync, for the title block's revision line. */
  lastSyncedAt?: string | null;
  /** The live map, for the frame, scale bar and zoom buttons. */
  mapInstance?: MapboxMap | null;
  /** The selected store's grid square, lit in the frame. */
  selectedGrid?: GridRef | null;
}

const fmt = (n: number) => n.toLocaleString("en-CA");

/**
 * The home page as an atlas plate (DESIGN.md, Layout frames). The map fills
 * a double neatline whose margin band carries the plate grid and the
 * graticule's degrees (PlateFrame). The title block, with its scale bar, and
 * the theme and zoom controls sit inside the frame; the credits are at the
 * foot of the index panel.
 *
 * Under 768px the plate is a single thin neatline that stops above the
 * sheet's peek height, so the map's attribution stays visible, and the title
 * block becomes a compact title box.
 */
export default function Plate({
  map,
  mapOverlay,
  panel,
  storeCount,
  recordedCount = null,
  shownCount = null,
  failed = false,
  pending = false,
  lastSyncedAt = null,
  mapInstance = null,
  selectedGrid = null,
}: PlateProps) {
  const count = fmt(storeCount);
  const quiet = (text: string) => <span className="font-display text-ink-quiet italic">{text}</span>;

  // The plate's legend line: what's on the plate right now. It follows the
  // index's filters, and a failed load reads as one.
  const status = pending
    ? quiet("counting the stores…")
    : failed
      ? quiet("stores not loaded")
      : shownCount === null
        ? null
        : shownCount === 0
          ? `none of ${count} shown`
          : `${fmt(shownCount)} of ${count} shown`;

  return (
    <div className="relative h-dvh overflow-hidden bg-bg md:grid md:grid-cols-[minmax(0,1fr)_var(--panel-w)]">
      <section
        aria-labelledby="plate-title"
        className="absolute inset-x-0 top-0 bottom-(--sheet-peek) md:relative md:inset-auto md:min-h-0"
      >
        {/* Outer neatline */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-(--plate-inset) z-10 border border-line-strong"
        />

        {/* Inner neatline: the map's window */}
        <div className="absolute inset-(--plate-o) overflow-hidden md:border md:border-ink-faint">
          {map}
          {mapOverlay}
        </div>

        {/* The margin band: grid letters and numbers, degrees */}
        <PlateFrame map={mapInstance} selected={selectedGrid} />

        {/* Title block (desktop). On a phone it stays for screen readers and
            the compact title box below stands in for it on screen. */}
        <div className="sr-only md:not-sr-only md:absolute md:top-[calc(var(--plate-o)+0.875rem)] md:left-[calc(var(--plate-o)+0.875rem)] md:z-10 md:w-[19.875rem] md:border md:border-ink-faint md:bg-bg-raised md:px-4 md:pt-3.5 md:pb-3">
          <p className="text-label font-medium tracking-[0.2em] text-ink-dim uppercase">Indie Books Atlas</p>
          <div aria-hidden="true" className="mt-2.5 mb-2 border-t-2 border-ink" />
          <h1 id="plate-title" className="font-display text-[1.75rem] leading-[1.1] font-bold text-balance text-ink">
            Independent Bookstores of Canada
          </h1>
          <p className="mt-2 font-mono text-[0.75rem] leading-normal text-ink-dim tabular-nums">
            Plate 1 ·{" "}
            {status ?? (
              <>
                {count} stores mapped{recordedCount !== null && <> of {fmt(recordedCount)} recorded</>}
              </>
            )}
          </p>
          <ScaleBar map={mapInstance} />
          <p className="mt-2 text-[0.75rem] leading-[1.45] text-ink-quiet italic">
            Lambert conformal conic projection, standard parallels 49°N and 77°N.
            {lastSyncedAt && <> Revised to {formatSyncDate(lastSyncedAt)}.</>}
          </p>
        </div>

        {/* Compact title box (mobile) */}
        <div
          aria-hidden="true"
          className="absolute top-[calc(var(--plate-o)+0.5rem)] left-[calc(var(--plate-o)+0.5rem)] z-10 border border-ink-faint bg-bg-raised px-2.5 pt-2 pb-1.5 md:hidden"
        >
          <p className="font-display text-[1.0625rem] leading-none font-bold text-ink">Indie Books Atlas</p>
          <p className="mt-1 font-mono text-[0.65625rem] text-ink-dim tabular-nums">
            Plate 1 · {status ?? <>{count} stores mapped</>}
          </p>
        </div>

        {/* Plate controls */}
        <div className="absolute top-[calc(var(--plate-o)+0.5rem)] right-[calc(var(--plate-o)+0.5rem)] z-10 flex flex-col items-end gap-2 md:top-[calc(var(--plate-o)+0.75rem)] md:right-[calc(var(--plate-o)+0.75rem)]">
          <ThemeToggle />
          <ZoomControls map={mapInstance} />
        </div>
      </section>

      {panel}
    </div>
  );
}
