import MapExplorer from '@/components/map/MapExplorer';
import { getLastSyncedAt } from '@/lib/freshness';
import { getStoresGeoJSON } from '@/lib/stores';

// Rebuilt hourly so pipeline syncs show up; admin edits revalidate it at once.
export const revalidate = 3600;

export default async function HomePage() {
  // The slugs give the "recorded" count (every public store, mapped or not),
  // the same figure /about prints. An empty list means the query failed.
  const [geojson, lastSyncedAt] = await Promise.all([
    getStoresGeoJSON(),
    getLastSyncedAt(),
  ]);

  return (
    <main>
      <MapExplorer
        initialData={geojson}
        lastSyncedAt={lastSyncedAt?.toISOString() ?? null}
      />
    </main>
  );
}
