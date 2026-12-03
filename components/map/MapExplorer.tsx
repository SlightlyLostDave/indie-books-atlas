'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import type mapboxgl from 'mapbox-gl';
import StoreMap from '@/components/map/StoreMap';
import BrowseSidebar from '@/components/map/BrowseSidebar';
import SelectionCallout from '@/components/map/SelectionCallout';
import StoresUnavailable from '@/components/map/StoresUnavailable';
import StoreSidebar from '@/components/store/StoreSidebar';
import Plate from '@/components/layout/Plate';
import MapPanel from '@/components/layout/MapPanel';
import { CreditLinks, Imprint } from '@/components/layout/Footer';
import {
  NO_FILTERS,
  UNPLACED,
  filterFeatures,
  hasFilters,
  regionBounds,
  type BrowseFilters,
} from '@/lib/browse';
import { gridRef } from '@/lib/map/plateGrid';
import { stackCounts } from '@/lib/map/storeLayers';
import { creditLinkClass } from '@/lib/styles';
import type { StoreFeature, StoreFeatureCollection } from '@/lib/types';

interface MapExplorerProps {
  /** `null` when the stores query failed (lib/stores.ts). */
  initialData: StoreFeatureCollection | null;
  /** ISO timestamp of the last successful data sync, if known. */
  lastSyncedAt: string | null;
}

/** A selection, and whether the map should move to it (it shouldn't for a map click). */
interface Selection {
  slug: string;
  focus: boolean;
}

export default function MapExplorer({
  initialData,
  lastSyncedAt,
}: MapExplorerProps) {
  const [selection, setSelection] = useState<Selection | null>(null);
  const [filters, setFilters] = useState<BrowseFilters>(NO_FILTERS);
  const [map, setMap] = useState<mapboxgl.Map | null>(null);
  const clearSelection = useCallback(() => setSelection(null), []);

  // A failed load arrives as null: the plate says the stores didn't load
  // rather than showing an empty atlas (AUDIT F-STATE-3).
  const failed = initialData === null;
  const features = useMemo(() => initialData?.features ?? [], [initialData]);

  const bySlug = useMemo(
    () =>
      new Map<string, StoreFeature>(
        features.map((f) => [f.properties.slug, f]),
      ),
    [features],
  );

  // Every filter runs client-side against the data loaded once on mount
  // (CLAUDE.md, Map architecture). The map gets the filtered collection,
  // each store marked with how many records share its point.
  const filtered = useMemo(
    () => filterFeatures(features, filters),
    [features, filters],
  );
  const stacks = useMemo(() => stackCounts(filtered), [filtered]);
  const mapData = useMemo<StoreFeatureCollection>(
    () => ({
      type: 'FeatureCollection',
      features: filtered.map((f) => {
        const stack = stacks.get(f.geometry.coordinates.join(',')) ?? 1;
        return stack > 1 ? { ...f, properties: { ...f.properties, stack } } : f;
      }),
    }),
    [filtered, stacks],
  );

  // The region the index is set to, for the camera (DESIGN.md, Motion:
  // filter change). Framed on every store in the province, not just the
  // ones the search or specialty leave, so the regional plate is stable.
  const province = filters.province;
  const frame = useMemo(() => {
    if (province === null || province === UNPLACED) {
      return { key: province ?? 'national', bounds: 'national' as const };
    }
    const bounds = regionBounds(
      features.filter((f) => f.properties.province === province),
    );
    return { key: province, bounds: bounds ?? ('national' as const) };
  }, [features, province]);

  const selected = selection ? (bySlug.get(selection.slug) ?? null) : null;
  const selectedGrid = selected
    ? gridRef(...selected.geometry.coordinates)
    : null;
  const selectedStack = selected
    ? (stacks.get(selected.geometry.coordinates.join(',')) ?? 1)
    : 1;

  const selectFromMap = useCallback(
    (slug: string) => setSelection({ slug, focus: false }),
    [],
  );
  const selectFromIndex = useCallback(
    (slug: string) => setSelection({ slug, focus: true }),
    [],
  );

  // Escape returns from a store entry to the index.
  useEffect(() => {
    if (!selected) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') clearSelection();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selected, clearSelection]);

  return (
    <Plate
      storeCount={features.length}
      shownCount={hasFilters(filters) ? filtered.length : null}
      failed={failed}
      lastSyncedAt={lastSyncedAt}
      mapInstance={map}
      selectedGrid={selectedGrid}
      map={
        <StoreMap
          data={mapData}
          onSelectStore={selectFromMap}
          selected={selected}
          focus={selected && selection?.focus ? selected : null}
          frame={frame}
          onMap={setMap}
        />
      }
      mapOverlay={
        <SelectionCallout
          map={map}
          selected={selected}
          gridRef={selectedGrid}
          stack={selectedStack}
        />
      }
      panel={
        <MapPanel
          mode={selected ? 'entry' : 'index'}
          entryKey={selected?.properties.slug ?? null}
          onBack={clearSelection}
          gridLabel={selectedGrid?.label ?? null}
          footer={
            selected ? null : (
              // The credits, at the foot of the index (the plate's bottom
              // margin carries the graticule's degrees).
              <div className="flex flex-col gap-2 border-t border-ink-faint px-[1.125rem] pt-4 pb-6 text-ui md:px-7">
                <p className="text-meta text-ink-quiet">
                  Map data ©{' '}
                  <a
                    href="https://www.openstreetmap.org/copyright"
                    target="_blank"
                    rel="noopener noreferrer"
                    className={creditLinkClass}
                  >
                    OpenStreetMap contributors
                  </a>
                </p>
                <CreditLinks />
                <Imprint className="text-meta" />
              </div>
            )
          }
        >
          {selected ? (
            <StoreSidebar
              store={selected.properties}
              coordinates={selected.geometry.coordinates}
            />
          ) : failed ? (
            <StoresUnavailable lastSyncedAt={lastSyncedAt} />
          ) : (
            <BrowseSidebar
              features={features}
              filtered={filtered}
              filters={filters}
              onFiltersChange={setFilters}
              onSelectStore={selectFromIndex}
              lastSyncedAt={lastSyncedAt}
            />
          )}
        </MapPanel>
      }
    />
  );
}
