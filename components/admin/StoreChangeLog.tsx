import type { ReactNode } from "react";
import { getStoreChangeLog } from "@/lib/admin/changeLog";
import { fieldLabel, figure, operationLabel, sourceLabel } from "@/components/admin/labels";
import { Unknown } from "@/components/store/EntryParts";
import { formatLogTime, provinceName } from "@/lib/format";
import { specialtyLabel } from "@/lib/specialties";
import type { ChangeLogEntry } from "@/lib/admin/types";

const LIMIT = 50;

/** String-valued columns set as figures (Plex Mono) rather than words. */
const FIGURE_FIELDS = new Set(["location", "merged_into", "slug"]);

/**
 * The store's change log: every recorded write to it, from the admin and
 * from the pipeline, newest first. Read-only. It loads on its own (the page
 * wraps it in Suspense) and fails on its own, so the form above stays usable
 * when the log can't be read.
 */
export async function StoreChangeLog({ storeId }: { storeId: string | number }) {
  let log: { entries: ChangeLogEntry[]; total: number };
  try {
    log = await getStoreChangeLog(storeId, LIMIT);
  } catch (error) {
    console.error(error);
    return (
      <ChangeLogFrame>
        <p role="alert" className="mt-(--gap-stack) border-l-2 border-danger pl-2 text-ui text-ink-dim">
          <span className="font-medium text-danger">
            <span aria-hidden="true">× </span>The change log didn&apos;t load.
          </span>{" "}
          The record above is unaffected. Reload the page to try again.
        </p>
      </ChangeLogFrame>
    );
  }

  const { entries, total } = log;

  if (entries.length === 0) {
    return (
      <ChangeLogFrame>
        <p className="mt-(--gap-stack) border-t border-ink-faint pt-(--row-y) text-ui text-ink-dim">
          No changes recorded for this store yet.
        </p>
      </ChangeLogFrame>
    );
  }

  const note =
    total > entries.length ? (
      <>
        Newest first · showing <Figure>{figure(entries.length)}</Figure> of <Figure>{figure(total)}</Figure>
      </>
    ) : (
      <>
        Newest first · {total === 1 ? "one change" : <>all <Figure>{figure(total)}</Figure> changes</>}
      </>
    );

  return (
    <ChangeLogFrame note={note}>
      <ol className="mt-(--gap-stack) border-t border-ink-faint text-ui">
        {entries.map((entry, i) => (
          <li
            key={`${entry.created_at}-${i}`}
            className="grid grid-cols-1 gap-1 border-b border-line py-(--row-y) sm:grid-cols-[10rem_minmax(0,1fr)] sm:gap-6"
          >
            <time dateTime={entry.created_at} className="font-mono text-meta text-ink-quiet tabular-nums sm:pt-px">
              {formatLogTime(entry.created_at)}
            </time>
            <div className="min-w-0">
              <p>
                <span className="font-medium text-ink">{operationLabel(entry.operation)}</span>{" "}
                <span className="text-ink-dim">· {sourceLabel(entry.source)}</span>
              </p>
              <EntryBody diff={entry.diff} />
            </div>
          </li>
        ))}
      </ol>
    </ChangeLogFrame>
  );
}

/** While the log is read: the section's head in place and one status line. */
export function StoreChangeLogLoading() {
  return (
    <ChangeLogFrame>
      <p role="status" className="mt-(--gap-stack) border-t border-ink-faint pt-(--row-y) font-display text-ui text-ink-quiet italic">
        Reading the change log…
      </p>
    </ChangeLogFrame>
  );
}

function ChangeLogFrame({ note, children }: { note?: ReactNode; children: ReactNode }) {
  return (
    <section aria-labelledby="change-log-heading" className="mt-(--gap-section) max-w-[60rem]">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-t-2 border-ink pt-3">
        <h2 id="change-log-heading" className="font-display text-heading font-semibold text-ink">
          Change log
        </h2>
        {note && <p className="font-display text-ui text-ink-dim italic">{note}</p>}
      </div>
      {children}
    </section>
  );
}

function Figure({ children }: { children: ReactNode }) {
  return <span className="font-mono not-italic tabular-nums">{children}</span>;
}

type FieldDiff = Record<string, { from?: unknown; to?: unknown }>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** `{field: {from, to}}`, the shape both the admin and the pipeline write for an update. */
function isFieldDiff(diff: unknown): diff is FieldDiff {
  if (!isRecord(diff)) return false;
  const values = Object.values(diff);
  return values.length > 0 && values.every((v) => isRecord(v) && ("from" in v || "to" in v));
}

/**
 * The body of one entry, read from the diff's shape rather than the
 * operation's name, so a pipeline row with an unexpected operation still
 * reads sensibly.
 */
function EntryBody({ diff }: { diff: unknown }) {
  if (isFieldDiff(diff)) {
    return (
      <dl className="mt-1 grid grid-cols-1 gap-x-4 gap-y-1 sm:grid-cols-[minmax(0,10rem)_minmax(0,1fr)]">
        {Object.entries(diff).map(([key, change]) => (
          <div key={key} className="contents">
            <dt className="text-ink-dim">
              <FieldName field={key} />
            </dt>
            <dd className="min-w-0 break-words text-ink">
              <Value field={key} value={change.from} />
              <span className="text-ink-dim"> → </span>
              <Value field={key} value={change.to} />
            </dd>
          </div>
        ))}
      </dl>
    );
  }

  if (isRecord(diff) && typeof diff.reason === "string" && Object.keys(diff).length === 1) {
    return <p className="mt-1 break-words text-ink-dim">{diff.reason}</p>;
  }

  if (isRecord(diff)) {
    const fields = Object.entries(diff);
    if (fields.length === 0) return null;
    return (
      <details className="mt-1">
        <summary className="cursor-pointer text-ink-dim hover:text-ink">
          Snapshot · <Figure>{figure(fields.length)}</Figure> {fields.length === 1 ? "field" : "fields"}
        </summary>
        <dl className="mt-1 grid grid-cols-1 gap-x-4 gap-y-1 sm:grid-cols-[minmax(0,10rem)_minmax(0,1fr)]">
          {fields.map(([key, value]) => (
            <div key={key} className="contents">
              <dt className="text-ink-dim">
                <FieldName field={key} />
              </dt>
              <dd className="min-w-0 break-words text-ink">
                <Value field={key} value={value} />
              </dd>
            </div>
          ))}
        </dl>
      </details>
    );
  }

  if (diff == null) return null;
  return <p className="mt-1 font-mono text-meta break-all text-ink-dim">{JSON.stringify(diff)}</p>;
}

function FieldName({ field }: { field: string }) {
  const label = fieldLabel(field);
  return label ?? <span className="font-mono text-meta">{field}</span>;
}

/** One value as the record held it. An empty value reads as absence (DESIGN.md, principle 5). */
function Value({ field, value }: { field: string; value: unknown }) {
  if (value == null || value === "" || (Array.isArray(value) && value.length === 0)) {
    return <Unknown>Not recorded</Unknown>;
  }
  if (typeof value === "boolean") {
    return <>{value ? "Yes" : "No"}</>;
  }
  if (typeof value === "number") {
    return <span className="font-mono tabular-nums">{value}</span>;
  }
  if (typeof value === "string") {
    if (field === "province") return <>{provinceName(value)}</>;
    if (field === "source") return <>{sourceLabel(value)}</>;
    // Identifiers and coordinates are figures: a merged-into id, a PostGIS point.
    if (FIGURE_FIELDS.has(field) || field.endsWith("_id")) {
      return <span className="font-mono text-meta break-all">{value}</span>;
    }
    if (field.endsWith("_at") && !Number.isNaN(Date.parse(value))) {
      return <span className="font-mono tabular-nums">{formatLogTime(value)}</span>;
    }
    return <>{value}</>;
  }
  if (Array.isArray(value) && value.every((v) => typeof v === "string")) {
    return <>{(field === "specialties" ? value.map(specialtyLabel) : value).join(", ")}</>;
  }
  return <span className="line-clamp-3 font-mono text-meta break-all text-ink-dim">{JSON.stringify(value)}</span>;
}
