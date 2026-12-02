import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MAX_IMAGE_BYTES = 1024 * 1024;
const extensions: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && new URL(origin).origin !== new URL(request.url).origin) {
    return NextResponse.json({ error: "This request could not be verified." }, { status: 403 });
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
  const { data: isAdmin, error: adminError } = await supabase.rpc("is_current_platform_admin");
  if (adminError || !isAdmin) return NextResponse.json({ error: "Administrator access only." }, { status: 403 });

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "The Spotlight form could not be read." }, { status: 400 });
  }

  const title = String(formData.get("title") ?? "").trim();
  const companyName = String(formData.get("company_name") ?? "TIZIBANE").trim();
  const category = String(formData.get("category") ?? "Company review").trim();
  const body = String(formData.get("body") ?? "").trim();
  const sourceUrl = String(formData.get("source_url") ?? "").trim();
  const status = String(formData.get("status") ?? "draft");
  const expiryInput = String(formData.get("expires_on") ?? "").trim();
  const expiryUtcInput = String(formData.get("expires_at_utc") ?? "").trim();
  const validExpiryDate = /^\d{4}-\d{2}-\d{2}$/.test(expiryInput);
  const expiresAt = validExpiryDate
    ? (expiryUtcInput ? new Date(expiryUtcInput) : new Date(`${expiryInput}T23:59:59.999Z`))
    : null;
  const files = formData.getAll("images").filter((value): value is File => value instanceof File && value.size > 0);

  if (title.length < 3 || title.length > 140 || companyName.length < 2 || companyName.length > 100 ||
      category.length < 2 || category.length > 60 || body.length < 20 || body.length > 5000 ||
      !["draft", "published"].includes(status)) {
    return NextResponse.json({ error: "Please check the title, company, category, content and publishing status." }, { status: 400 });
  }
  if (!expiresAt || !Number.isFinite(expiresAt.getTime()) || expiresAt.getTime() <= Date.now()) {
    return NextResponse.json({ error: "Choose a future expiry date." }, { status: 400 });
  }
  if (files.length !== 4) return NextResponse.json({ error: "Exactly four Spotlight images are required." }, { status: 400 });
  if (files.some(file => !extensions[file.type] || file.size > MAX_IMAGE_BYTES)) {
    return NextResponse.json({ error: "Use JPG, PNG or WebP images up to 1 MB each." }, { status: 400 });
  }
  if (sourceUrl) {
    try {
      const url = new URL(sourceUrl);
      if (url.protocol !== "https:" || url.username || url.password) throw new Error();
    } catch {
      return NextResponse.json({ error: "The source link must be a valid HTTPS URL." }, { status: 400 });
    }
  }

  const now = new Date().toISOString();
  const { data: review, error: insertError } = await supabase.from("spotlight_company_reviews").insert({
    title, company_name: companyName, category, body, source_url: sourceUrl || null,
    status: "draft", created_by: user.id, published_at: null,
    is_pinned: formData.get("is_pinned") === "on", expires_at: expiresAt.toISOString(), image_paths: [],
  }).select("id").single();

  if (insertError || !review) {
    return NextResponse.json({ error: "The official Spotlight feature could not be saved." }, { status: 500 });
  }

  const uploadedPaths: string[] = [];
  for (const file of files) {
    const path = `${review.id}/${crypto.randomUUID()}.${extensions[file.type]}`;
    const { error } = await supabase.storage.from("spotlight-official").upload(path, file, {
      contentType: file.type, cacheControl: "3600", upsert: false,
    });
    if (error) {
      if (uploadedPaths.length) await supabase.storage.from("spotlight-official").remove(uploadedPaths);
      await supabase.from("spotlight_company_reviews").delete().eq("id", review.id);
      return NextResponse.json({ error: "One or more images could not be uploaded. Nothing was published; please try again." }, { status: 500 });
    }
    uploadedPaths.push(path);
  }

  const { data: saved, error: saveError } = await supabase.from("spotlight_company_reviews")
    .update({ image_paths: uploadedPaths, status, published_at: status === "published" ? now : null, updated_at: now }).eq("id", review.id).select("id").maybeSingle();
  if (saveError || !saved) {
    await supabase.storage.from("spotlight-official").remove(uploadedPaths);
    await supabase.from("spotlight_company_reviews").delete().eq("id", review.id);
    return NextResponse.json({ error: "The four images could not be attached to the feature. Nothing was published; please try again." }, { status: 500 });
  }

  revalidatePath("/home");
  revalidatePath("/");
  revalidatePath("/home/connect");
  revalidatePath("/home/premium/admin");
  return NextResponse.json({ success: true, id: review.id }, {
    status: 201,
    headers: { "Cache-Control": "private, no-store" },
  });
}
