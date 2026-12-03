/**
 * Display names for values the admin shows. Presentation only: the stored
 * values (lib/admin/types.ts) are unchanged.
 */
const SOURCE_LABELS: Record<string, string> = {
  admin: "Admin",
  manual: "Manual",
  ciba: "CIBA",
  alq: "ALQ",
  google_places: "Google Places",
  osm: "OpenStreetMap",
  wikidata: "Wikidata",
  community_submission: "Community",
};

/** "osm" → "OpenStreetMap". Unknown sources pass through. */
export function sourceLabel(source: string): string {
  return SOURCE_LABELS[source] ?? source;
}

/** A count as a figure: "1,072". */
export function figure(n: number): string {
  return n.toLocaleString("en-CA");
}

/** Store columns in the words the edit form uses. */
const FIELD_LABELS: Record<string, string> = {
  name: "Name",
  slug: "Slug",
  short_description: "Description",
  city: "City",
  province: "Province",
  postal_code: "Postal code",
  address_line1: "Address",
  address_line2: "Address, line 2",
  lat: "Latitude",
  lng: "Longitude",
  location: "Location",
  phone: "Telephone",
  website: "Website",
  instagram: "Instagram",
  hours_raw: "Hours",
  hours_parsed: "Hours, parsed",
  specialties: "Specialties",
  source: "Source",
  data_quality_score: "Completeness",
  is_verified: "Verified",
  needs_review: "Needs review",
  is_permanently_closed: "Permanently closed",
  is_deleted: "Deleted",
  deleted_at: "Deleted on",
  merged_into: "Merged into",
  osm_id: "OpenStreetMap ID",
  google_place_id: "Google Place ID",
};

/** "hours_raw" → "Hours". Returns null for a column it doesn't know, so the caller can set the raw key in mono. */
export function fieldLabel(key: string): string | null {
  return FIELD_LABELS[key] ?? null;
}

const OPERATION_LABELS: Record<string, string> = {
  insert: "Record created",
  update: "Edited",
  flag_review: "Flagged for review",
};

/** A change_log operation as a word: "update" → "Edited". Unknown operations pass through. */
export function operationLabel(operation: string): string {
  return OPERATION_LABELS[operation] ?? operation;
}
