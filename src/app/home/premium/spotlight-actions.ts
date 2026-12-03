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

export async function deleteExpiredSpotlightCompanyReview(formData: FormData) {
  const { supabase } = await requireSpotlightAdmin();
  const id = String(formData.get("id") ?? "");
  if (!validId(id)) redirect("/home/premium/admin?spotlightError=Invalid%20Spotlight%20record");
  const { data: review, error: readError } = await supabase.from("spotlight_company_reviews")
    .select("expires_at,image_paths").eq("id", id).maybeSingle();
  if (readError || !review) redirect("/home/premium/admin?spotlightError=Expired%20Spotlight%20could%20not%20be%20found");
  if (!review.expires_at || new Date(review.expires_at).getTime() > Date.now()) {
    redirect("/home/premium/admin?spotlightError=Only%20expired%20Spotlights%20can%20be%20permanently%20deleted%20here");
  }

  const paths = (review.image_paths ?? []) as string[];
  if (paths.length) {
    const { error: cleanupError } = await supabase.storage.from("spotlight-official").remove(paths);
    if (cleanupError) {
      redirect("/home/premium/admin?spotlightError=Carousel%20images%20could%20not%20be%20removed.%20The%20expired%20record%20has%20been%20kept%20so%20you%20can%20retry.");
    }
  }

  const { data: deleted, error: deleteError } = await supabase.from("spotlight_company_reviews")
    .delete().eq("id", id).select("id").maybeSingle();
  if (deleteError || !deleted) {
    redirect("/home/premium/admin?spotlightError=Images%20were%20removed%20but%20the%20expired%20Spotlight%20record%20could%20not%20be%20deleted.%20Please%20retry.");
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
