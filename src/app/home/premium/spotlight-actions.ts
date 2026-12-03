"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

type SpotlightStorageRemove = (bucket: string, paths: string[]) => Promise<{ error: { message: string } | null }>;

/** Adapter boundary for deterministic tests of scoped Storage cleanup and retry behavior. */
export async function removeSpotlightStoragePaths(
  remove: SpotlightStorageRemove,
  bucket: string,
  paths: string[],
): Promise<{ message: string } | null> {
  if (!paths.length) return null;
  try {
    const { error } = await remove(bucket, paths);
    return error ? { message: error.message } : null;
  } catch (error) {
    return { message: error instanceof Error ? error.message : "Storage removal failed unexpectedly" };
  }
}

async function requireSpotlightAdmin() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: isAdmin, error } = await supabase.rpc("is_current_platform_admin");
  if (error || !isAdmin) redirect("/home/premium?error=Administrator%20access%20only");
  return { supabase, user };
}
function validId(value: string) { return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value); }
function refreshSpotlight(officialId?: string) {
  revalidatePath("/home");
  revalidatePath("/");
  revalidatePath("/home/connect");
  revalidatePath("/home/premium/admin");
  if (officialId) revalidatePath(`/spotlight/official/${officialId}`);
}

export async function setSpotlightCompanyReviewStatus(formData: FormData) {
  const { supabase } = await requireSpotlightAdmin();
  const id = String(formData.get("id") ?? "");
  const status = String(formData.get("status") ?? "");
  if (!validId(id) || !["draft", "published", "archived"].includes(status)) redirect("/home/premium/admin?spotlightError=Invalid%20company%20review%20action");
  if (status === "published") {
    const { data: current, error: readError } = await supabase.from("spotlight_company_reviews").select("expires_at").eq("id", id).maybeSingle();
    if (readError || !current) redirect("/home/premium/admin?spotlightError=Company%20review%20could%20not%20be%20found");
    if (current.expires_at && new Date(current.expires_at).getTime() <= Date.now()) {
      redirect("/home/premium/admin?spotlightError=This%20Spotlight%20has%20expired.%20Create%20a%20new%20feature%20instead.");
    }
  }
  const now = new Date().toISOString();
  const { data, error } = await supabase.from("spotlight_company_reviews").update({
    status, published_at: status === "published" ? now : null, updated_at: now,
  }).eq("id", id).select("id").maybeSingle();
  if (error || !data) redirect("/home/premium/admin?spotlightError=Could%20not%20update%20company%20review");
  refreshSpotlight(id);
  redirect("/home/premium/admin?spotlight=company-updated");
}

export async function deleteSpotlightCompanyReview(formData: FormData) {
  const { supabase, user } = await requireSpotlightAdmin();
  const id = String(formData.get("id") ?? "");
  if (!validId(id)) redirect("/home/premium/admin?spotlightError=Invalid%20Spotlight%20record");

  const { data: review, error: readError } = await supabase.from("spotlight_company_reviews")
    .select("id,title,image_paths,updated_at").eq("id", id).maybeSingle();
  if (readError || !review) redirect("/home/premium/admin?spotlightError=Spotlight%20post%20could%20not%20be%20found");

  const paths = review.image_paths;
  if (!Array.isArray(paths) || paths.some((path: unknown) =>
    typeof path !== "string" || !path.startsWith(`${id}/`) || path.includes("..") || path.startsWith("/")
  ) || new Set(paths).size !== paths.length) {
    redirect("/home/premium/admin?spotlightError=Artwork%20references%20failed%20safety%20checks.%20No%20content%20was%20deleted.");
  }

  const { data: audit, error: auditError } = await supabase.from("admin_content_deletion_audit").insert({ actor_id: user.id, content_type: "spotlight_official", content_id: id, content_title: review.title, content_status: "official", storage_bucket: "spotlight-official", storage_paths: paths, outcome: "started" }).select("id").single();
  if (auditError || !audit) redirect("/home/premium/admin?spotlightError=Could%20not%20create%20the%20required%20deletion%20audit.%20Nothing%20was%20deleted.");

  // Remove only the artwork explicitly attached to this one official post.
  // Keep the database record if Storage cleanup fails so the administrator can retry.
  {
    const cleanupError = await removeSpotlightStoragePaths((bucket, scopedPaths) => supabase.storage.from(bucket).remove(scopedPaths), "spotlight-official", paths);
    if (cleanupError) {
      await supabase.from("admin_content_deletion_audit").update({ outcome: "storage_failed", details: cleanupError.message }).eq("id", audit.id);
      console.error("[spotlight-delete] Artwork cleanup failed", { postId: id, error: cleanupError.message });
      // Storage may have removed some objects before returning an error. Hide the post
      // while keeping its row and remaining paths available for a safe administrator retry.
      const { error: archiveError } = await supabase.from("spotlight_company_reviews")
        .update({ status: "archived", updated_at: new Date().toISOString() }).eq("id", id);
      if (archiveError) console.error("[spotlight-delete] Could not hide post after artwork cleanup failure", { postId: id, error: archiveError.message });
      refreshSpotlight(id);
      redirect("/home/premium/admin?spotlightError=Artwork%20cleanup%20was%20incomplete.%20The%20post%20has%20been%20archived%20where%20possible%20and%20remains%20available%20for%20administrator%20retry.");
    }
  }

  const { data: deleted, error: deleteError } = await supabase.from("spotlight_company_reviews")
    .delete().eq("id", id).eq("updated_at", review.updated_at).select("id").maybeSingle();
  if (deleteError || !deleted) {
    await supabase.from("admin_content_deletion_audit").update({ outcome: "database_failed", details: deleteError?.message ?? "Post changed or no longer exists." }).eq("id", audit.id);
    console.error("[spotlight-delete] Database deletion failed after artwork cleanup", { postId: id, error: deleteError?.message });
    // Keep a failed deletion out of public Spotlight while retaining its admin retry control.
    const { error: archiveError } = await supabase.from("spotlight_company_reviews")
      .update({ status: "archived", updated_at: new Date().toISOString() }).eq("id", id);
    if (archiveError) console.error("[spotlight-delete] Could not hide post after failed deletion", { postId: id, error: archiveError.message });
    refreshSpotlight(id);
    redirect("/home/premium/admin?spotlightError=Artwork%20was%20removed%20but%20the%20post%20record%20could%20not%20be%20deleted.%20It%20has%20been%20archived%20where%20possible%20and%20remains%20available%20for%20administrator%20retry.");
  }

  const { error: auditCompletionError } = await supabase.from("admin_content_deletion_audit").update({ outcome: "completed", completed_at: new Date().toISOString() }).eq("id", audit.id);
  if (auditCompletionError) console.error("[spotlight-delete] Could not finalize audit record", { postId: id, auditId: audit.id, error: auditCompletionError.message });
  refreshSpotlight(id);
  redirect("/home/premium/admin?spotlight=company-deleted");
}

export async function moderateSpotlightSubmission(formData: FormData) {
  const { supabase, user } = await requireSpotlightAdmin();
  const id = String(formData.get("id") ?? "");
  const status = String(formData.get("status") ?? "");
  const adminNote = String(formData.get("admin_note") ?? "").trim();
  if (!validId(id) || !["approved", "rejected", "request_changes"].includes(status) || adminNote.length > 1000 || (status !== "approved" && adminNote.length < 5)) redirect("/home/premium/admin?spotlightError=Add%20a%20clear%20review%20note%20of%20at%20least%205%20characters");
  const now = new Date().toISOString();
  const { data, error } = await supabase.from("spotlight_submissions").update({
    status, admin_note: adminNote, reviewed_by: user.id, reviewed_at: now, updated_at: now,
  }).eq("id", id).eq("status", "pending").select("id").maybeSingle();
  if (error || !data) redirect("/home/premium/admin?spotlightError=This%20submission%20is%20no%20longer%20awaiting%20review.%20Refresh%20the%20queue.");
  refreshSpotlight();
  redirect("/home/premium/admin?spotlight=submission-reviewed");
}

export async function deleteSpotlightSubmission(formData: FormData) {
  const { supabase, user } = await requireSpotlightAdmin();
  const id = String(formData.get("id") ?? "");
  if (!validId(id)) redirect("/home/premium/admin?spotlightError=Invalid%20submission%20record");

  const { data: submission, error: readError } = await supabase.from("spotlight_submissions")
    .select("id,user_id,title,status,image_paths,updated_at").eq("id", id).maybeSingle();
  if (readError || !submission) redirect("/home/premium/admin?spotlightError=Spotlight%20submission%20could%20not%20be%20found");

  const paths = submission.image_paths;
  if (!Array.isArray(paths) || paths.length > 4 || paths.some((path: unknown) =>
    typeof path !== "string" ||
    !path.startsWith(`${submission.user_id}/${id}/`) ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\/[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\/[A-Za-z0-9_-]+\.(jpg|jpeg|png|webp)$/i.test(path)
  ) || new Set(paths).size !== paths.length) {
    redirect("/home/premium/admin?spotlightError=Submission%20artwork%20references%20failed%20safety%20checks.%20Nothing%20was%20deleted.");
  }

  const { data: audit, error: auditError } = await supabase.from("admin_content_deletion_audit").insert({
    actor_id: user.id, content_type: "spotlight_submission", content_id: id,
    content_title: submission.title, content_status: submission.status,
    storage_bucket: "spotlight-submissions", storage_paths: paths, outcome: "started",
  }).select("id").single();
  if (auditError || !audit) redirect("/home/premium/admin?spotlightError=Could%20not%20create%20the%20required%20deletion%20audit.%20Nothing%20was%20deleted.");

  {
    const error = await removeSpotlightStoragePaths((bucket, scopedPaths) => supabase.storage.from(bucket).remove(scopedPaths), "spotlight-submissions", paths);
    if (error) {
      await supabase.from("admin_content_deletion_audit").update({ outcome: "storage_failed", details: error.message }).eq("id", audit.id);
      redirect("/home/premium/admin?spotlightError=Artwork%20cleanup%20failed.%20The%20submission%20record%20was%20kept%20so%20you%20can%20retry.");
    }
  }

  const { error: databaseCleanupError } = await supabase.rpc("admin_delete_spotlight_submission", {
    p_submission_id: id,
    p_expected_updated_at: submission.updated_at,
  });
  if (databaseCleanupError) {
    const { error: auditUpdateError } = await supabase.from("admin_content_deletion_audit")
      .update({ outcome: "database_failed", details: databaseCleanupError.message }).eq("id", audit.id);
    if (auditUpdateError) console.error("[spotlight-submission-delete] Audit update failed", { submissionId: id, error: auditUpdateError.message });
    redirect("/home/premium/admin?spotlightError=Artwork%20was%20removed%20but%20the%20submission%20or%20notification%20records%20could%20not%20be%20cleaned.%20Refresh%20and%20retry.");
  }

  const { error: auditCompletionError } = await supabase.from("admin_content_deletion_audit").update({ outcome: "completed", completed_at: new Date().toISOString() }).eq("id", audit.id);
  if (auditCompletionError) console.error("[spotlight-submission-delete] Could not finalize audit record", { submissionId: id, auditId: audit.id, error: auditCompletionError.message });
  refreshSpotlight();
  redirect("/home/premium/admin?spotlight=submission-deleted");
}

export async function retrySpotlightDeletionCleanup(formData: FormData) {
  const { supabase } = await requireSpotlightAdmin();
  const auditId = String(formData.get("audit_id") ?? "");
  if (!validId(auditId)) redirect("/home/premium/admin?spotlightError=Invalid%20deletion%20audit%20record");

  const { data: audit, error: auditReadError } = await supabase.from("admin_content_deletion_audit")
    .select("id,content_type,content_id,storage_bucket,storage_paths,outcome")
    .eq("id", auditId).maybeSingle();
  if (auditReadError || !audit || !["storage_failed","database_failed"].includes(audit.outcome)) {
    redirect("/home/premium/admin?spotlightError=This%20deletion%20record%20is%20not%20eligible%20for%20a%20cleanup%20retry");
  }

  const expectedBucket = audit.content_type === "spotlight_submission" ? "spotlight-submissions" : audit.content_type === "spotlight_official" ? "spotlight-official" : "";
  if (!expectedBucket || audit.storage_bucket !== expectedBucket || !Array.isArray(audit.storage_paths) || audit.storage_paths.length > 4) {
    redirect("/home/premium/admin?spotlightError=Deletion%20audit%20scope%20failed%20safety%20checks");
  }
  const paths = audit.storage_paths as string[];
  const safePaths = paths.every(path => typeof path === "string" && !path.includes("..") && !path.startsWith("/") && (audit.content_type === "spotlight_submission"
    ? /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\/[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\/[A-Za-z0-9_-]+\.(jpg|jpeg|png|webp)$/i.test(path) && path.split("/")[1] === audit.content_id
    : path.startsWith(`${audit.content_id}/`) && /^[0-9a-f-]{36}\/[A-Za-z0-9_-]+\.(jpg|jpeg|png|webp)$/i.test(path)));
  if (!safePaths || new Set(paths).size !== paths.length) redirect("/home/premium/admin?spotlightError=Stored%20artwork%20paths%20failed%20safety%20checks");

  {
    const error = await removeSpotlightStoragePaths((bucket, scopedPaths) => supabase.storage.from(bucket).remove(scopedPaths), expectedBucket, paths);
    if (error) {
      await supabase.from("admin_content_deletion_audit").update({ outcome: "storage_failed", details: error.message }).eq("id", audit.id);
      redirect("/home/premium/admin?spotlightError=Storage%20cleanup%20retry%20failed.%20The%20audit%20record%20has%20been%20retained.");
    }
  }

  if (audit.content_type === "spotlight_submission") {
    const { data: submission, error } = await supabase.from("spotlight_submissions")
      .select("id,image_paths,updated_at").eq("id", audit.content_id).maybeSingle();
    if (error) {
      await supabase.from("admin_content_deletion_audit").update({ outcome: "database_failed", details: error.message }).eq("id", audit.id);
      redirect("/home/premium/admin?spotlightError=Could%20not%20verify%20the%20submission%20record%20for%20retry");
    }
    if (submission && JSON.stringify(submission.image_paths ?? []) !== JSON.stringify(paths)) {
      await supabase.from("admin_content_deletion_audit").update({ outcome: "database_failed", details: "Current artwork paths differ from the audited deletion scope; manual review required." }).eq("id", audit.id);
      redirect("/home/premium/admin?spotlightError=Submission%20artwork%20changed.%20Automatic%20retry%20was%20stopped%20to%20protect%20new%20files.");
    }
    if (submission) {
      const { error: rpcError } = await supabase.rpc("admin_delete_spotlight_submission", { p_submission_id: audit.content_id, p_expected_updated_at: submission.updated_at });
      if (rpcError) {
        await supabase.from("admin_content_deletion_audit").update({ outcome: "database_failed", details: rpcError.message }).eq("id", audit.id);
        redirect("/home/premium/admin?spotlightError=Submission%20database%20cleanup%20retry%20failed");
      }
    }
  } else {
    const { data: review, error } = await supabase.from("spotlight_company_reviews")
      .select("id,image_paths,updated_at").eq("id", audit.content_id).maybeSingle();
    if (error) {
      await supabase.from("admin_content_deletion_audit").update({ outcome: "database_failed", details: error.message }).eq("id", audit.id);
      redirect("/home/premium/admin?spotlightError=Could%20not%20verify%20the%20official%20post%20for%20retry");
    }
    if (review && JSON.stringify(review.image_paths ?? []) !== JSON.stringify(paths)) {
      await supabase.from("admin_content_deletion_audit").update({ outcome: "database_failed", details: "Current artwork paths differ from the audited deletion scope; manual review required." }).eq("id", audit.id);
      redirect("/home/premium/admin?spotlightError=Official%20artwork%20changed.%20Automatic%20retry%20was%20stopped%20to%20protect%20new%20files.");
    }
    if (review) {
      const { data: deleted, error: deleteError } = await supabase.from("spotlight_company_reviews").delete()
        .eq("id", audit.content_id).eq("updated_at", review.updated_at).select("id").maybeSingle();
      if (deleteError || !deleted) {
        await supabase.from("admin_content_deletion_audit").update({ outcome: "database_failed", details: deleteError?.message ?? "Official post changed during retry." }).eq("id", audit.id);
        redirect("/home/premium/admin?spotlightError=Official%20post%20database%20cleanup%20retry%20failed");
      }
    }
  }

  const { error: completionError } = await supabase.from("admin_content_deletion_audit")
    .update({ outcome: "completed", completed_at: new Date().toISOString(), details: null }).eq("id", audit.id);
  if (completionError) {
    console.error("[spotlight-delete-retry] Could not finalize audit", { auditId, error: completionError.message });
    redirect("/home/premium/admin?spotlightError=Deletion%20cleanup%20finished%20but%20the%20audit%20could%20not%20be%20finalized");
  }
  refreshSpotlight(audit.content_type === "spotlight_official" ? audit.content_id : undefined);
  redirect("/home/premium/admin?spotlight=deletion-retried");
}
