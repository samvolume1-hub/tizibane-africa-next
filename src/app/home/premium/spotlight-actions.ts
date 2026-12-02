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
function validId(value: string) { return /^[0-9a-f-]{36}$/i.test(value); }
function refreshSpotlight() {
  revalidatePath("/home");
  revalidatePath("/");
  revalidatePath("/home/connect");
  revalidatePath("/home/premium/admin");
}

export async function createSpotlightCompanyReview(formData: FormData) {
  const { supabase, user } = await requireSpotlightAdmin();
  const title = String(formData.get("title") ?? "").trim();
  const companyName = String(formData.get("company_name") ?? "TIZIBANE").trim();
  const category = String(formData.get("category") ?? "Company review").trim();
  const body = String(formData.get("body") ?? "").trim();
  const sourceUrl = String(formData.get("source_url") ?? "").trim();
  const status = String(formData.get("status") ?? "draft");
  const expiryInput = String(formData.get("expires_on") ?? "").trim();
  const expiresAt = /^\\d{4}-\\d{2}-\\d{2}$/.test(expiryInput) ? new Date(`${expiryInput}T23:59:59.999Z`) : null;
  const files = formData.getAll("images").filter((value): value is File => value instanceof File && value.size > 0);
  const extensions: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

  if (title.length < 3 || title.length > 140 || companyName.length < 2 || companyName.length > 100 || category.length < 2 || category.length > 60 || body.length < 20 || body.length > 5000 || !["draft", "published"].includes(status)) {
    redirect("/home/premium/admin?spotlightError=Check%20the%20company%20review%20fields");
  }
  if (!expiresAt || !Number.isFinite(expiresAt.getTime()) || expiresAt.getTime() <= Date.now()) {
    redirect("/home/premium/admin?spotlightError=Choose%20a%20future%20expiry%20date");
  }
  if (files.length !== 4) redirect("/home/premium/admin?spotlightError=Upload%20exactly%20four%20Spotlight%20images");
  if (files.some(file => !extensions[file.type] || file.size > 1024 * 1024)) {
    redirect("/home/premium/admin?spotlightError=Use%20JPG,%20PNG%20or%20WebP%20images%20up%20to%201%20MB%20each");
  }
  if (sourceUrl) {
    try { const url = new URL(sourceUrl); if (url.protocol !== "https:" || url.username || url.password) throw new Error(); }
    catch { redirect("/home/premium/admin?spotlightError=Source%20link%20must%20be%20a%20valid%20HTTPS%20URL"); }
  }

  const now = new Date().toISOString();
  const { data: review, error: insertError } = await supabase.from("spotlight_company_reviews").insert({
    title, company_name: companyName, category, body, source_url: sourceUrl || null,
    status, created_by: user.id, published_at: status === "published" ? now : null,
    is_pinned: formData.get("is_pinned") === "on", expires_at: expiresAt.toISOString(), image_paths: [],
  }).select("id").single();
  if (insertError || !review) redirect("/home/premium/admin?spotlightError=Company%20review%20could%20not%20be%20saved");

  const uploadedPaths: string[] = [];
  for (const file of files) {
    const path = `${review.id}/${crypto.randomUUID()}.${extensions[file.type]}`;
    const { error } = await supabase.storage.from("spotlight-official").upload(path, file, {
      contentType: file.type, cacheControl: "31536000", upsert: false,
    });
    if (error) {
      if (uploadedPaths.length) await supabase.storage.from("spotlight-official").remove(uploadedPaths);
      await supabase.from("spotlight_company_reviews").delete().eq("id", review.id);
      redirect("/home/premium/admin?spotlightError=One%20or%20more%20Spotlight%20images%20could%20not%20be%20uploaded");
    }
    uploadedPaths.push(path);
  }

  const { data: saved, error: saveError } = await supabase.from("spotlight_company_reviews")
    .update({ image_paths: uploadedPaths, updated_at: now }).eq("id", review.id).select("id").maybeSingle();
  if (saveError || !saved) {
    await supabase.storage.from("spotlight-official").remove(uploadedPaths);
    await supabase.from("spotlight_company_reviews").delete().eq("id", review.id);
    redirect("/home/premium/admin?spotlightError=Spotlight%20images%20could%20not%20be%20attached%20to%20the%20post");
  }
  refreshSpotlight();
  redirect("/home/premium/admin?spotlight=company-created");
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
  const { data: deleted, error: deleteError } = await supabase.from("spotlight_company_reviews")
    .delete().eq("id", id).select("id").maybeSingle();
  if (deleteError || !deleted) redirect("/home/premium/admin?spotlightError=Expired%20Spotlight%20could%20not%20be%20deleted");
  const paths = (review.image_paths ?? []) as string[];
  const { error: cleanupError } = paths.length
    ? await supabase.storage.from("spotlight-official").remove(paths)
    : { error: null };
  refreshSpotlight();
  redirect(cleanupError
    ? "/home/premium/admin?spotlight=company-deleted&spotlightCleanup=1"
    : "/home/premium/admin?spotlight=company-deleted");
}

export async function moderateSpotlightSubmission(formData: FormData) {
  const { supabase, user } = await requireSpotlightAdmin();
  const id = String(formData.get("id") ?? "");
  const status = String(formData.get("status") ?? "");
  const adminNote = String(formData.get("admin_note") ?? "").trim();
  if (!validId(id) || !["approved", "rejected"].includes(status) || adminNote.length > 1000) redirect("/home/premium/admin?spotlightError=Invalid%20submission%20review");
  const now = new Date().toISOString();
  const { data, error } = await supabase.from("spotlight_submissions").update({
    status, admin_note: adminNote, reviewed_by: user.id, reviewed_at: now, updated_at: now,
  }).eq("id", id).select("id").maybeSingle();
  if (error || !data) redirect("/home/premium/admin?spotlightError=Could%20not%20save%20submission%20review");
  refreshSpotlight();
  redirect("/home/premium/admin?spotlight=submission-reviewed");
}
