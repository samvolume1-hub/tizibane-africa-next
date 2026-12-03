import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MAX_IMAGE_BYTES = 1024 * 1024;
const MAX_REQUEST_BYTES = 4 * MAX_IMAGE_BYTES + 64 * 1024;
const extensions: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

async function hasValidImageSignature(file: File) {
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  if (file.type === "image/jpeg") return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (file.type === "image/png") return bytes.length >= 8 &&
    bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 &&
    bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a;
  if (file.type === "image/webp") return bytes.length >= 12 &&
    String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" &&
    String.fromCharCode(...bytes.slice(8, 12)) === "WEBP";
  return false;
}


export async function PUT(request: Request) {
  const maxUpdateBytes = 4 * MAX_IMAGE_BYTES + 128 * 1024;
  const contentLength = request.headers.get("content-length");
  if (contentLength !== null && (!/^\d+$/.test(contentLength) || Number(contentLength) > maxUpdateBytes)) {
    return NextResponse.json({ error: "The update is too large. Four images of up to 1 MB each are supported." }, { status: 413 });
  }
  try {
    const origin = request.headers.get("origin");
    if (!origin || new URL(origin).origin !== new URL(request.url).origin) {
      return NextResponse.json({ error: "This request could not be verified." }, { status: 403 });
    }
  } catch {
    return NextResponse.json({ error: "This request could not be verified." }, { status: 403 });
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
  const { data: isAdmin, error: adminError } = await supabase.rpc("is_current_platform_admin");
  if (adminError || !isAdmin) return NextResponse.json({ error: "Administrator access only." }, { status: 403 });

  let formData: FormData;
  try {
    const reader = request.body?.getReader();
    if (!reader) return NextResponse.json({ error: "The Spotlight update body is missing." }, { status: 400 });
    const chunks: BlobPart[] = [];
    let totalBytes = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > maxUpdateBytes) {
        await reader.cancel();
        return NextResponse.json({ error: "The update is too large. Four images of up to 1 MB each are supported." }, { status: 413 });
      }
      chunks.push(value.slice().buffer as ArrayBuffer);
    }
    reader.releaseLock();
    const boundedRequest = new Request(request.url, {
      method: "PUT", headers: request.headers, body: new Blob(chunks),
    });
    formData = await boundedRequest.formData();
  } catch {
    return NextResponse.json({ error: "The Spotlight update could not be read." }, { status: 400 });
  }

  const id = String(formData.get("id") ?? "");
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) return NextResponse.json({ error: "Invalid Spotlight record." }, { status: 400 });

  const title = String(formData.get("title") ?? "").trim();
  const companyName = String(formData.get("company_name") ?? "").trim();
  const category = String(formData.get("category") ?? "").trim();
  const body = String(formData.get("body") ?? "").trim();
  const sourceUrl = String(formData.get("source_url") ?? "").trim();
  const status = String(formData.get("status") ?? "");
  const expiryInput = String(formData.get("expires_on") ?? "").trim();
  const validExpiry = /^\d{4}-\d{2}-\d{2}$/.test(expiryInput) &&
    Number.isFinite(Date.parse(`${expiryInput}T00:00:00.000Z`)) &&
    new Date(`${expiryInput}T00:00:00.000Z`).toISOString().slice(0, 10) === expiryInput;
  const expiresAt = validExpiry ? new Date(`${expiryInput}T23:59:59.999Z`) : null;
  if (title.length < 3 || title.length > 140 || companyName.length < 2 || companyName.length > 100 ||
      category.length < 2 || category.length > 60 || body.length < 20 || body.length > 5000 ||
      !["draft", "published", "archived"].includes(status) || !expiresAt ||
      !Number.isFinite(expiresAt.getTime()) || expiresAt.getTime() <= Date.now()) {
    return NextResponse.json({ error: "Check the title, company, category, feature text, status and future expiry date." }, { status: 400 });
  }
  if (sourceUrl.length > 1000) return NextResponse.json({ error: "The source link is too long." }, { status: 400 });
  if (sourceUrl) {
    try {
      const url = new URL(sourceUrl);
      if (url.protocol !== "https:" || url.username || url.password) throw new Error();
    } catch { return NextResponse.json({ error: "The source link must be a valid HTTPS URL." }, { status: 400 }); }
  }

  const { data: current, error: readError } = await supabase.from("spotlight_company_reviews")
    .select("id,image_paths,status,published_at,updated_at").eq("id", id).maybeSingle();
  if (readError || !current) return NextResponse.json({ error: "The official Spotlight post could not be found." }, { status: 404 });
  const oldPaths = (current.image_paths ?? []) as string[];
  const safePath = new RegExp(`^${id}/[A-Za-z0-9_-]+\\.(?:jpg|png|webp)import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MAX_IMAGE_BYTES = 1024 * 1024;
const MAX_REQUEST_BYTES = 4 * MAX_IMAGE_BYTES + 64 * 1024;
const extensions: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

async function hasValidImageSignature(file: File) {
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  if (file.type === "image/jpeg") return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (file.type === "image/png") return bytes.length >= 8 &&
    bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 &&
    bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a;
  if (file.type === "image/webp") return bytes.length >= 12 &&
    String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" &&
    String.fromCharCode(...bytes.slice(8, 12)) === "WEBP";
  return false;
}


export async function PUT(request: Request) {
  const maxUpdateBytes = 4 * MAX_IMAGE_BYTES + 128 * 1024;
  const contentLength = request.headers.get("content-length");
  if (contentLength !== null && (!/^\d+$/.test(contentLength) || Number(contentLength) > maxUpdateBytes)) {
    return NextResponse.json({ error: "The update is too large. Four images of up to 1 MB each are supported." }, { status: 413 });
  }
  try {
    const origin = request.headers.get("origin");
    if (!origin || new URL(origin).origin !== new URL(request.url).origin) {
      return NextResponse.json({ error: "This request could not be verified." }, { status: 403 });
    }
  } catch {
    return NextResponse.json({ error: "This request could not be verified." }, { status: 403 });
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
  const { data: isAdmin, error: adminError } = await supabase.rpc("is_current_platform_admin");
  if (adminError || !isAdmin) return NextResponse.json({ error: "Administrator access only." }, { status: 403 });

  let formData: FormData;
  try {
    const reader = request.body?.getReader();
    if (!reader) return NextResponse.json({ error: "The Spotlight update body is missing." }, { status: 400 });
    const chunks: BlobPart[] = [];
    let totalBytes = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > maxUpdateBytes) {
        await reader.cancel();
        return NextResponse.json({ error: "The update is too large. Four images of up to 1 MB each are supported." }, { status: 413 });
      }
      chunks.push(value.slice().buffer as ArrayBuffer);
    }
    reader.releaseLock();
    const boundedRequest = new Request(request.url, {
      method: "PUT", headers: request.headers, body: new Blob(chunks),
    });
    formData = await boundedRequest.formData();
  } catch {
    return NextResponse.json({ error: "The Spotlight update could not be read." }, { status: 400 });
  }

  const id = String(formData.get("id") ?? "");
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) return NextResponse.json({ error: "Invalid Spotlight record." }, { status: 400 });

  const title = String(formData.get("title") ?? "").trim();
  const companyName = String(formData.get("company_name") ?? "").trim();
  const category = String(formData.get("category") ?? "").trim();
  const body = String(formData.get("body") ?? "").trim();
  const sourceUrl = String(formData.get("source_url") ?? "").trim();
  const status = String(formData.get("status") ?? "");
  const expiryInput = String(formData.get("expires_on") ?? "").trim();
  const validExpiry = /^\d{4}-\d{2}-\d{2}$/.test(expiryInput) &&
    Number.isFinite(Date.parse(`${expiryInput}T00:00:00.000Z`)) &&
    new Date(`${expiryInput}T00:00:00.000Z`).toISOString().slice(0, 10) === expiryInput;
  const expiresAt = validExpiry ? new Date(`${expiryInput}T23:59:59.999Z`) : null;
  if (title.length < 3 || title.length > 140 || companyName.length < 2 || companyName.length > 100 ||
      category.length < 2 || category.length > 60 || body.length < 20 || body.length > 5000 ||
      !["draft", "published", "archived"].includes(status) || !expiresAt ||
      !Number.isFinite(expiresAt.getTime()) || expiresAt.getTime() <= Date.now()) {
    return NextResponse.json({ error: "Check the title, company, category, feature text, status and future expiry date." }, { status: 400 });
  }
  if (sourceUrl.length > 1000) return NextResponse.json({ error: "The source link is too long." }, { status: 400 });
  if (sourceUrl) {
    try {
      const url = new URL(sourceUrl);
      if (url.protocol !== "https:" || url.username || url.password) throw new Error();
    } catch { return NextResponse.json({ error: "The source link must be a valid HTTPS URL." }, { status: 400 }); }
  }

  const { data: current, error: readError } = await supabase.from("spotlight_company_reviews")
    .select("id,image_paths,status,published_at,updated_at").eq("id", id).maybeSingle();
  if (readError || !current) return NextResponse.json({ error: "The official Spotlight post could not be found." }, { status: 404 });
  const oldPaths = (current.image_paths ?? []) as string[];
, "i");
  if (oldPaths.length !== 4 || oldPaths.some(path => typeof path !== "string" || !safePath.test(path)) || new Set(oldPaths).size !== 4) {
    return NextResponse.json({ error: "This post does not have four safely managed images. No changes were made." }, { status: 409 });
  }

  const expectedUpdatedAt = String(formData.get("expected_updated_at") ?? "");
  if (!expectedUpdatedAt || expectedUpdatedAt !== current.updated_at) {
    return NextResponse.json({ error: "This Spotlight post has changed since you opened it. Refresh the editor and review the latest version before saving." }, { status: 409 });
  }

  const replaceAll = String(formData.get("replace_all_images") ?? "") === "true";
  const slots: Array<{ index: number; file: File }> = [];
  if (replaceAll) {
    const entries = formData.getAll("images");
    const files = entries.filter((value): value is File => value instanceof File && value.size > 0);
    if (entries.length !== 4 || files.length !== 4) return NextResponse.json({ error: "Select exactly four replacement images." }, { status: 400 });
    files.forEach((file, index) => slots.push({ index, file }));
  } else {
    for (let index = 0; index < 4; index += 1) {
      const value = formData.get(`image_${index}`);
      if (value instanceof File && value.size > 0) slots.push({ index, file: value });
    }
  }
  if (slots.some(({ file }) => !extensions[file.type] || file.size > MAX_IMAGE_BYTES) ||
      slots.reduce((total, slot) => total + slot.file.size, 0) > 4 * MAX_IMAGE_BYTES) {
    return NextResponse.json({ error: "Use JPG, PNG or WebP replacement images up to 1 MB each." }, { status: 400 });
  }
  if (slots.length && !(await Promise.all(slots.map(({ file }) => hasValidImageSignature(file)))).every(Boolean)) {
    return NextResponse.json({ error: "One or more replacement files are not valid JPG, PNG or WebP images." }, { status: 400 });
  }

  const nextPaths = [...oldPaths];
  const uploadedPaths: string[] = [];
  for (const { index, file } of slots) {
    const newPath = `${id}/${crypto.randomUUID()}.${extensions[file.type]}`;
    const { error } = await supabase.storage.from("spotlight-official").upload(newPath, file, {
      contentType: file.type, cacheControl: "3600", upsert: false,
    });
    if (error) {
      if (uploadedPaths.length) await supabase.storage.from("spotlight-official").remove(uploadedPaths);
      return NextResponse.json({ error: "A replacement image could not be uploaded. The saved post and its existing images were left unchanged." }, { status: 500 });
    }
    uploadedPaths.push(newPath);
    nextPaths[index] = newPath;
  }

  const now = new Date().toISOString();
  const { data: saved, error: saveError } = await supabase.from("spotlight_company_reviews").update({
    title, company_name: companyName, category, body, source_url: sourceUrl || null,
    expires_at: expiresAt.toISOString(), status,
    published_at: status === "published" ? (current.status === "published" && current.published_at ? current.published_at : now) : null,
    is_pinned: String(formData.get("is_pinned") ?? "") === "on",
    image_paths: nextPaths, updated_at: now,
  }).eq("id", id).eq("updated_at", expectedUpdatedAt).select("id").maybeSingle();

  if (saveError || !saved) {
    if (uploadedPaths.length) await supabase.storage.from("spotlight-official").remove(uploadedPaths);
    return NextResponse.json({ error: "The Spotlight update could not be saved. The existing post and images remain unchanged." }, { status: 500 });
  }

  const replacedOldPaths = slots.map(({ index }) => oldPaths[index]);
  let warning: string | undefined;
  if (replacedOldPaths.length) {
    const { error: cleanupError } = await supabase.storage.from("spotlight-official").remove(replacedOldPaths);
    if (cleanupError) warning = "Your post was saved, but one or more old image files could not be cleaned up. Please contact support before retrying.";
  }

  revalidatePath("/home");
  revalidatePath("/");
  revalidatePath("/home/connect");
  revalidatePath("/home/premium/admin");
  return NextResponse.json({ success: true, id, warning }, {
    status: 200, headers: { "Cache-Control": "private, no-store" },
  });
}

export async function POST(request: Request) {
  const contentLength = request.headers.get("content-length");
  if (contentLength !== null && (!/^\d+$/.test(contentLength) || Number(contentLength) > MAX_REQUEST_BYTES)) {
    return NextResponse.json({ error: "The upload is too large. Four images of up to 1 MB each are supported." }, { status: 413 });
  }
  const origin = request.headers.get("origin");
  try {
    if (!origin || new URL(origin).origin !== new URL(request.url).origin) {
      return NextResponse.json({ error: "This request could not be verified." }, { status: 403 });
    }
  } catch {
    return NextResponse.json({ error: "This request could not be verified." }, { status: 403 });
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
  const { data: isAdmin, error: adminError } = await supabase.rpc("is_current_platform_admin");
  if (adminError || !isAdmin) return NextResponse.json({ error: "Administrator access only." }, { status: 403 });

  let formData: FormData;
  try {
    const reader = request.body?.getReader();
    if (!reader) return NextResponse.json({ error: "The Spotlight upload body is missing." }, { status: 400 });
    const chunks: BlobPart[] = [];
    let totalBytes = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > MAX_REQUEST_BYTES) {
        await reader.cancel();
        return NextResponse.json({ error: "The upload is too large. Four images of up to 1 MB each are supported." }, { status: 413 });
      }
      chunks.push(value.slice().buffer as ArrayBuffer);
    }
    reader.releaseLock();
    const boundedRequest = new Request(request.url, {
      method: "POST",
      headers: request.headers,
      body: new Blob(chunks),
    });
    formData = await boundedRequest.formData();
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
  const validExpiryDate = /^\d{4}-\d{2}-\d{2}$/.test(expiryInput) &&
    Number.isFinite(Date.parse(`${expiryInput}T00:00:00.000Z`)) &&
    new Date(`${expiryInput}T00:00:00.000Z`).toISOString().slice(0, 10) === expiryInput;
  const expiresAt = validExpiryDate
    ? (expiryUtcInput ? new Date(expiryUtcInput) : new Date(`${expiryInput}T23:59:59.999Z`))
    : null;
  const imageEntries = formData.getAll("images");
  const files = imageEntries.filter((value): value is File => value instanceof File && value.size > 0);

  if (title.length < 3 || title.length > 140 || companyName.length < 2 || companyName.length > 100 ||
      category.length < 2 || category.length > 60 || body.length < 20 || body.length > 5000 ||
      !["draft", "published"].includes(status)) {
    return NextResponse.json({ error: "Please check the title, company, category, content and publishing status." }, { status: 400 });
  }
  if (!expiresAt || !Number.isFinite(expiresAt.getTime()) || expiresAt.getTime() <= Date.now()) {
    return NextResponse.json({ error: "Choose a future expiry date." }, { status: 400 });
  }
  if (imageEntries.length !== 4 || files.length !== 4) return NextResponse.json({ error: "Exactly four Spotlight images are required." }, { status: 400 });
  if (files.some(file => !extensions[file.type] || file.size > MAX_IMAGE_BYTES) || files.reduce((total, file) => total + file.size, 0) > 4 * MAX_IMAGE_BYTES) {
    return NextResponse.json({ error: "Use JPG, PNG or WebP images up to 1 MB each." }, { status: 400 });
  }
  if (!(await Promise.all(files.map(hasValidImageSignature))).every(Boolean)) {
    return NextResponse.json({ error: "One or more files do not contain a valid JPG, PNG or WebP image." }, { status: 400 });
  }
  if (sourceUrl.length > 1000) return NextResponse.json({ error: "The source link is too long." }, { status: 400 });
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
