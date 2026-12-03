"use server";

import { revalidatePath } from "next/cache";
import * as storesDal from "@/lib/admin/stores";
import { storeEditSchema, setPermanentlyClosedSchema } from "@/lib/admin/schemas";
import { ChangeLogWriteError } from "@/lib/admin/changeLog";

/**
 * `saved: true` on a failure means the store row was written but its
 * change_log row wasn't (the two writes aren't one transaction), so the UI
 * must not say "nothing was changed".
 */
type ActionResult =
  | { success: true }
  | { success: false; error: string; saved?: boolean };

function revalidateStoreSurfaces(slug: string) {
  revalidatePath("/admin/stores");
  revalidatePath(`/admin/stores/${slug}`);
  revalidatePath("/admin");
  // The public home page reads getStoresGeoJSON() directly (not through the
  // cached API route), so a change that affects RLS-gated public visibility
  // (e.g. verification) needs this too.
  revalidatePath("/");
  revalidatePath("/api/stores-geojson");
}

function failure(slug: string, err: unknown, fallback: string): ActionResult {
  if (err instanceof ChangeLogWriteError) {
    revalidateStoreSurfaces(slug);
    return {
      success: false,
      saved: true,
      error: `The change was saved, but its change-log entry wasn't: ${err.message}`,
    };
  }
  return { success: false, error: err instanceof Error ? err.message : fallback };
}

export async function updateStoreAction(
  slug: string,
  input: unknown,
): Promise<ActionResult> {
  const parsed = storeEditSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }

  try {
    await storesDal.updateStore(slug, parsed.data);
    revalidateStoreSurfaces(slug);
    return { success: true };
  } catch (err) {
    return failure(slug, err, "Update failed");
  }
}

export async function toggleVerifiedAction(
  slug: string,
  value: boolean,
): Promise<ActionResult> {
  try {
    await storesDal.setVerified(slug, value);
    revalidateStoreSurfaces(slug);
    return { success: true };
  } catch (err) {
    return failure(slug, err, "Update failed");
  }
}

export async function clearNeedsReviewAction(slug: string): Promise<ActionResult> {
  try {
    await storesDal.clearNeedsReview(slug);
    revalidateStoreSurfaces(slug);
    return { success: true };
  } catch (err) {
    return failure(slug, err, "Update failed");
  }
}

export async function setPermanentlyClosedAction(
  slug: string,
  input: unknown,
): Promise<ActionResult> {
  const parsed = setPermanentlyClosedSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }

  try {
    await storesDal.setPermanentlyClosed(slug, parsed.data.value, parsed.data.reason);
    revalidateStoreSurfaces(slug);
    return { success: true };
  } catch (err) {
    return failure(slug, err, "Update failed");
  }
}

export async function softDeleteStoreAction(slug: string): Promise<ActionResult> {
  try {
    await storesDal.softDeleteStore(slug);
    revalidateStoreSurfaces(slug);
    return { success: true };
  } catch (err) {
    return failure(slug, err, "Delete failed");
  }
}

export async function restoreStoreAction(slug: string): Promise<ActionResult> {
  try {
    await storesDal.restoreStore(slug);
    revalidateStoreSurfaces(slug);
    return { success: true };
  } catch (err) {
    return failure(slug, err, "Restore failed");
  }
}
