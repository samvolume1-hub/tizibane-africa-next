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
function refreshSpotlight() {
  revalidatePath("/home");
  revalidatePath("/");
  revalidatePath("/home/connect");
  revalidatePath("/home/premium/admin");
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
  refreshSpotlight();
  redirect("/home/premium/admin?spotlight=company-updated");
}

export async function deleteSpotlightCompanyReview(formData: FormData) {
  const { supabase } = await requireSpotlightAdmin();
  const id = String(formData.get("id") ?? "");
  if (!validId(id)) redirect("/home/premium/admin?spotlightError=Invalid%20Spotlight%20record");

  const { data: review, error: readError } = await supabase.from("spotlight_company_reviews")
    .select("id,title,image_paths").eq("id", id).maybeSingle();
  if (readError || !review) redirect("/home/premium/admin?spotlightError=Spotlight%20post%20could%20not%20be%20found");

  // All official artwork is uploaded to a folder named with this exact review UUID.
  // Validate recorded paths and enumerate the folder so orphaned replacements are also cleaned.
  const storage = supabase.storage.from("spotlight-official");
  const recordedPaths = Array.isArray(review.image_paths) ? review.image_paths as string[] : [];
  const validObjectPath = new RegExp(`^${id}/[A-Za-z0-9_-]+\\.(?:jpg|png|webp)$`, "i");
  if (recordedPaths.some(path => typeof path !== "string" || !validObjectPath.test(path))) {
    redirect("/home/premium/admin?spotlightError=The%20post%20contains%20an%20unexpected%20artwork%20path.%20Nothing%20was%20deleted.");
  }

  const discoveredPaths: string[] = [];
  for (let offset = 0; ; offset += 100) {
    const { data: files, error: listError } = await storage.list(id, { limit: 100, offset, sortBy: { column: "name", order: "asc" } });
    if (listError) redirect("/home/premium/admin?spotlightError=Artwork%20could%20not%20be%20listed.%20The%20post%20was%20kept%20so%20you%20can%20retry.");
    const entries = files ?? [];
    for (const file of entries) {
      if (!file.name || !validObjectPath.test(`${id}/${file.name}`)) {
        redirect("/home/premium/admin?spotlightError=An%20unexpected%20object%20was%20found%20in%20this%20post%27s%20artwork%20folder.%20Nothing%20was%20deleted.");
      }
      discoveredPaths.push(`${id}/${file.name}`);
    }
    if (entries.length < 100) break;
  }

  const artworkPaths = [...new Set([...recordedPaths, ...discoveredPaths])];
  if (artworkPaths.length) {
    const { error: storageError } = await storage.remove(artworkPaths);
    if (storageError) redirect("/home/premium/admin?spotlightError=Some%20Spotlight%20artwork%20could%20not%20be%20removed.%20The%20post%20record%20was%20kept%20so%20you%20can%20retry.");
  }

  // Only remove references explicitly typed/marked for official Spotlight.
  // Generic post notifications and community activity are deliberately untouched.
  const { error: notificationSubjectError } = await supabase.from("notifications")
    .delete().eq("kind", "official_spotlight").eq("subject_id", id);
  if (notificationSubjectError) redirect("/home/premium/admin?spotlightError=Artwork%20was%20removed%2C%20but%20official%20Spotlight%20notifications%20could%20not%20be%20cleaned.%20The%20post%20was%20kept%20so%20you%20can%20retry.");

  const { error: notificationMetadataError } = await supabase.from("notifications")
    .delete().contains("metadata", { spotlight_company_review_id: id });
  if (notificationMetadataError) redirect("/home/premium/admin?spotlightError=Artwork%20was%20removed%2C%20but%20marked%20notification%20references%20could%20not%20be%20cleaned.%20The%20post%20was%20kept%20so%20you%20can%20retry.");

  const { error: activityError } = await supabase.from("community_activity")
    .delete().eq("target_type", "official_spotlight").eq("target_id", id);
  if (activityError) redirect("/home/premium/admin?spotlightError=Artwork%20was%20removed%2C%20but%20official%20activity%20references%20could%20not%20be%20cleaned.%20The%20post%20was%20kept%20so%20you%20can%20retry.");

  const { data: deleted, error: deleteError } = await supabase.from("spotlight_company_reviews")
    .delete().eq("id", id).select("id").maybeSingle();
  if (deleteError || !deleted) {
    redirect("/home/premium/admin?spotlightError=Artwork%20and%20known%20references%20were%20cleaned%2C%20but%20the%20post%20record%20could%20not%20be%20deleted.%20Please%20retry.");
  }

  refreshSpotlight();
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
