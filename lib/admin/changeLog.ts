import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAdminAction } from "@/lib/admin/auth";
import type { ChangeLogDiff, ChangeLogEntry } from "@/lib/admin/types";

/**
 * Thrown when the `stores` write already succeeded but its `change_log` row
 * didn't. The two writes aren't one transaction, so callers must not report
 * this as "nothing changed".
 */
export class ChangeLogWriteError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ChangeLogWriteError";
  }
}

/**
 * Every admin write to `stores` also writes a `change_log` row, matching
 * the pipeline's existing audit-trail convention (insert/update/flag_review
 * operations, `diff` shaped as `{"field": {"from": ..., "to": ...}}`).
 *
 * `source` is the Postgres enum `data_source_type` (manual, ciba, alq,
 * google_places, osm, wikidata, community_submission). A person's edit in the
 * admin is `manual`: the top of the source priority. There is no `admin` value.
 */
export async function writeChangeLog(
  storeId: string | number,
  operation: "insert" | "update" | "flag_review",
  diff: ChangeLogDiff | { reason: string },
) {
  if (Object.keys(diff).length === 0) {
    return;
  }

  const supabase = createAdminClient();
  const { error } = await supabase.from("change_log").insert({
    store_id: storeId,
    operation,
    source: "manual",
    diff,
  });

  if (error) {
    throw new ChangeLogWriteError(error.message);
  }
}

/** Builds a `{"field": {"from": ..., "to": ...}}` diff of only changed fields. */
export function buildDiff<T extends object>(
  before: T,
  after: Partial<T>,
): ChangeLogDiff {
  const diff: ChangeLogDiff = {};
  const beforeRecord = before as Record<string, unknown>;
  const afterRecord = after as Record<string, unknown>;

  for (const key of Object.keys(after)) {
    const fromValue = beforeRecord[key];
    const toValue = afterRecord[key];

    if (JSON.stringify(fromValue) !== JSON.stringify(toValue)) {
      diff[key] = { from: fromValue, to: toValue };
    }
  }

  return diff;
}

/**
 * A store's change log, newest first: the latest `limit` rows plus the total
 * count, so the page can say how much it isn't showing. Read-only. Like the
 * other admin reads it throws on failure rather than returning an empty log,
 * so "no changes" is never a failed query in disguise.
 */
export async function getStoreChangeLog(
  storeId: string | number,
  limit = 50,
): Promise<{ entries: ChangeLogEntry[]; total: number }> {
  await requireAdminAction();
  const supabase = createAdminClient();

  const { data, error, count } = await supabase
    .from("change_log")
    .select("operation, source, diff, created_at", { count: "exact" })
    .eq("store_id", storeId)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) {
    throw new Error(`Failed to load change_log for store ${storeId}: ${error.message}`);
  }

  const entries = (data ?? []) as unknown as ChangeLogEntry[];
  return { entries, total: count ?? entries.length };
}
