"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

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
  if (paths.length) {
    const { error: cleanupError } = await supabase.storage.from("spotlight-official").remove(paths);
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
    .select("id,user_id,title,status,image_paths").eq("id", id).maybeSingle();
  if (readError || !submission) redirect("/home/premium/admin?spotlightError=Spotlight%20submission%20could%20not%20be%20found");

  const paths = submission.image_paths;
  if (!Array.isArray(paths) || paths.length > 4 || paths.some((path: unknown) =>
    typeof path !== "string" ||
    !path.startsWith(`${submission.user_id}/${id}/`) ||
    !/^[0-9a-f-]{36}\/[0-9a-f-]{36}\/[A-Za-z0-9_-]+\.(jpg|jpeg|png|webp)$/i.test(path)
  ) || new Set(paths).size !== paths.length) {
    redirect("/home/premium/admin?spotlightError=Submission%20artwork%20references%20failed%20safety%20checks.%20Nothing%20was%20deleted.");
  }

  const { data: audit, error: auditError } = await supabase.from("admin_content_deletion_audit").insert({
    actor_id: user.id, content_type: "spotlight_submission", content_id: id,
    content_title: submission.title, content_status: submission.status,
    storage_bucket: "spotlight-submissions", storage_paths: paths, outcome: "started",
  }).select("id").single();
  if (auditError || !audit) redirect("/home/premium/admin?spotlightError=Could%20not%20create%20the%20required%20deletion%20audit.%20Nothing%20was%20deleted.");

  if (paths.length) {
    const { error } = await supabase.storage.from("spotlight-submissions").remove(paths);
    if (error) {
      await supabase.from("admin_content_deletion_audit").update({ outcome: "storage_failed", details: error.message }).eq("id", audit.id);
      redirect("/home/premium/admin?spotlightError=Artwork%20cleanup%20failed.%20The%20submission%20record%20was%20kept%20so%20you%20can%20retry.");
    }
  }

  const { error: notificationError } = await supabase.from("notifications").delete()
    .eq("recipient_id", submission.user_id).eq("subject_id", id)
    .in("kind", ["spotlight_submission_approved", "spotlight_submission_changes_requested", "spotlight_submission_rejected"]);
  if (notificationError) {
    await supabase.from("admin_content_deletion_audit").update({ outcome: "notification_cleanup_failed", details: notificationError.message }).eq("id", audit.id);
    redirect("/home/premium/admin?spotlightError=Artwork%20was%20removed%20but%20notification%20cleanup%20failed.%20Submission%20record%20was%20retained%20for%20retry.");
  }

  const { data: deleted, error: deleteError } = await supabase.from("spotlight_submissions")
    .delete().eq("id", id).eq("user_id", submission.user_id).select("id").maybeSingle();
  if (deleteError || !deleted) {
    await supabase.from("admin_content_deletion_audit").update({ outcome: "database_failed", details: deleteError?.message ?? "Submission changed or no longer exists." }).eq("id", audit.id);
    redirect("/home/premium/admin?spotlightError=Artwork%20was%20removed%20but%20the%20submission%20record%20could%20not%20be%20deleted.%20Retry%20after%20refreshing.");
  }

  await supabase.from("admin_content_deletion_audit").update({ outcome: "completed", completed_at: new Date().toISOString() }).eq("id", audit.id);
  refreshSpotlight();
  redirect("/home/premium/admin?spotlight=submission-deleted");
}
