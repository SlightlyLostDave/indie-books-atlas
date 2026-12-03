import MapExplorer from '@/components/map/MapExplorer';
import { getLastSyncedAt } from '@/lib/freshness';
import { getStoreSlugs, getStoresGeoJSON } from '@/lib/stores';

export default async function HomePage() {
  // The slugs give the "recorded" count (every public store, mapped or not),
  // the same figure /about prints. An empty list means the query failed.
  const [geojson, slugs, lastSyncedAt] = await Promise.all([
    getStoresGeoJSON(),
    getStoreSlugs(),
    getLastSyncedAt(),
  ]);

  return (
    <main>
      <MapExplorer
        initialData={geojson}
        recordedCount={slugs.length > 0 ? slugs.length : null}
        lastSyncedAt={lastSyncedAt?.toISOString() ?? null}
      />
    </main>
  );
}
