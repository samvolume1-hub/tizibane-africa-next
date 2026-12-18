import { NextResponse } from "next/server";
import { isTrustedRequestOrigin } from "@/lib/request-origin";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MAX_IMAGE_BYTES = 1024 * 1024;
const MAX_REQUEST_BYTES = 4 * MAX_IMAGE_BYTES + 96 * 1024;
const extensions: Record<string, string> = {
  "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp",
};
const categories = new Set([
  "Photography", "Digital Art & Design", "Visual Art & Illustration",
  "Music Talent", "Music talent", "Music Video (link only)", "Music video", "Other Creative Work",
]);

async function validImage(file: File) {
  const head = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  if (file.type === "image/jpeg") {
    if (head[0] !== 0xff || head[1] !== 0xd8 || head[2] !== 0xff || file.size < 4) return false;
    const tail = new Uint8Array(await file.slice(-2).arrayBuffer());
    return tail[0] === 0xff && tail[1] === 0xd9;
  }
  if (file.type === "image/png") {
    if (head.length < 8 || head[0] !== 0x89 || head[1] !== 0x50 || head[2] !== 0x4e || head[3] !== 0x47 ||
      head[4] !== 0x0d || head[5] !== 0x0a || head[6] !== 0x1a || head[7] !== 0x0a || file.size < 20) return false;
    const tail = new Uint8Array(await file.slice(-8).arrayBuffer());
    return String.fromCharCode(...tail.slice(0, 4)) === "IEND";
  }
  if (file.type === "image/webp") {
    if (head.length < 12) return false;
    return String.fromCharCode(...head.slice(0, 4)) === "RIFF" &&
      String.fromCharCode(...head.slice(8, 12)) === "WEBP" &&
      new DataView(head.buffer).getUint32(4, true) === file.size - 8;
  }
  return false;
}

function safePublicUrl(value: string) {
  if (!value) return "https://tizibane-africa-next.onrender.com/home/connect";
  if (value.length > 1000) throw new Error("Keep public links under 1,000 characters.");
  const url = new URL(value);
  if (url.protocol !== "https:" || url.username || url.password) throw new Error("Enter a valid public HTTPS link.");
  return url.toString();
}

async function signedImageUrls(supabase: Awaited<ReturnType<typeof createClient>>, rows: Array<{ id: string; image_paths?: string[] }>) {
  const paths = [...new Set(rows.flatMap(row => Array.isArray(row.image_paths) ? row.image_paths : []))];
  const { data, error } = paths.length
    ? await supabase.storage.from("spotlight-submissions").createSignedUrls(paths, 60 * 60)
    : { data: [], error: null };
  if (error) throw new Error("Submission artwork could not be loaded securely.");
  const urls = new Map((data ?? []).map(item => [item.path, item.signedUrl]));
  // Never silently omit a failed image: return the complete gallery or fail the response.
  // This keeps image order and the database path list in exact one-to-one alignment.
  return Object.fromEntries(rows.map(row => [row.id, (row.image_paths ?? []).map(path => {
    const url = urls.get(path);
    if (!url) throw new Error("One or more Spotlight images could not be signed.");
    return url;
  })]));
}

export async function GET(request: Request) {
  const view = new URL(request.url).searchParams.get("view") ?? "all";
  if (!["all", "company", "community", "submissions"].includes(view)) {
    return NextResponse.json({ error: "That Spotlight content view is not available." }, { status: 400 });
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (view === "submissions" && !user) {
    return NextResponse.json({ error: "Please sign in to view your private submissions." }, { status: 401 });
  }

  const response: {
    authenticated: boolean;
    companyReviews: Array<Record<string, unknown>>;
    communitySubmissions: Array<Record<string, unknown>>;
    submissions: Array<Record<string, unknown>>;
  } = { authenticated: Boolean(user), companyReviews: [], communitySubmissions: [], submissions: [] };

  if (view === "all" || view === "company") {
    const { data, error } = await supabase.from("spotlight_company_reviews")
      .select("id,title,company_name,category,body,source_url,image_paths,expires_at,is_pinned,published_at,created_at")
      .eq("status", "published").or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`)
      .order("is_pinned", { ascending: false }).order("published_at", { ascending: false }).limit(12);
    if (error) return NextResponse.json({ error: "Official Spotlight features are temporarily unavailable." }, { status: 503 });
    response.companyReviews = (data ?? []).map(review => ({
      ...review,
      image_urls: ((review.image_paths ?? []) as string[]).map(path => supabase.storage.from("spotlight-official").getPublicUrl(path).data.publicUrl),
    }));
  }

  if (view === "all" || view === "community") {
    let { data, error } = await supabase.from("spotlight_submissions")
      .select("id,category,title,public_url,note,image_paths,created_at")
      .eq("status", "approved").order("created_at", { ascending: false }).limit(8);

    // Keep already-approved legacy submissions visible while the artwork migration is pending.
    // New artwork paths are signed only when the column and private bucket are available.
    if (error?.code === "42703" && error.message.toLowerCase().includes("image_paths")) {
      const legacy = await supabase.from("spotlight_submissions")
        .select("id,category,title,public_url,note,created_at")
        .eq("status", "approved").order("created_at", { ascending: false }).limit(8);
      data = legacy.data?.map(item => ({ ...item, image_paths: [] })) ?? null;
      error = legacy.error;
    }
    if (error) return NextResponse.json({ error: "Approved community Spotlight work is temporarily unavailable." }, { status: 503 });
    try {
      const urls = await signedImageUrls(supabase, (data ?? []) as Array<{id:string;image_paths?:string[]}>);
      response.communitySubmissions = (data ?? []).map(item => ({ ...item, image_urls: urls[item.id] ?? [] }));
    } catch {
      return NextResponse.json({ error: "Approved community artwork could not be loaded securely. Please refresh." }, { status: 503 });
    }
  }

  if ((view === "all" || view === "submissions") && user) {
    const { data, error } = await supabase.from("spotlight_submissions")
      .select("id,category,title,public_url,note,image_paths,status,admin_note,created_at,reviewed_at")
      .eq("user_id", user.id).order("created_at", { ascending: false }).limit(20);
    if (error) return NextResponse.json({ error: "Your submission status is temporarily unavailable." }, { status: 503 });
    try {
      const urls = await signedImageUrls(supabase, data ?? []);
      response.submissions = (data ?? []).map(item => ({ ...item, image_urls: urls[item.id] ?? [] }));
    } catch {
      return NextResponse.json({ error: "Your private submission artwork could not be loaded securely. Please refresh." }, { status: 503 });
    }
  }

  return NextResponse.json(response, { headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: Request) {
  if (!isTrustedRequestOrigin(request, process.env.NEXT_PUBLIC_SITE_URL)) {
    return NextResponse.json({ error: "This request could not be verified." }, { status: 403 });
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Please sign in to submit work for review.", signInRequired: true }, { status: 401 });

  const length = request.headers.get("content-length");
  if (length !== null && (!/^\d+$/.test(length) || Number(length) > MAX_REQUEST_BYTES)) {
    return NextResponse.json({ error: "The submission is too large. Upload up to four images of 1 MB each." }, { status: 413 });
  }
  let form: FormData;
  try {
    const reader = request.body?.getReader();
    if (!reader) return NextResponse.json({ error: "The submission is empty." }, { status: 400 });
    const chunks: BlobPart[] = [];
    let total = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_REQUEST_BYTES) { await reader.cancel(); return NextResponse.json({ error: "The submission is too large." }, { status: 413 }); }
      chunks.push(value.slice().buffer as ArrayBuffer);
    }
    reader.releaseLock();
    form = await new Request(request.url, { method: "POST", headers: request.headers, body: new Blob(chunks) }).formData();
  } catch { return NextResponse.json({ error: "The submission could not be read." }, { status: 400 }); }

  const category = String(form.get("category") ?? "").trim();
  const title = String(form.get("title") ?? "").trim();
  const note = String(form.get("note") ?? "").trim();
  const urlInput = String(form.get("public_url") ?? "").trim();
  const entries = form.getAll("images");
  const files = entries.filter((item): item is File => item instanceof File && item.size > 0);
  if (!categories.has(category) || title.length < 2 || title.length > 140 || note.length > 500) {
    return NextResponse.json({ error: "Please check the category, title and description." }, { status: 400 });
  }
  const editingId = String(form.get("submission_id") ?? "");
  if (entries.length !== files.length || files.length > 4 || (!files.length && !urlInput && !editingId)) {
    return NextResponse.json({ error: "Upload one to four images, share a public HTTPS link, or do both." }, { status: 400 });
  }
  if (category === "Music Video (link only)" && (files.length > 0 || !urlInput)) {
    return NextResponse.json({ error: "For music videos, share a public HTTPS link only. Video files cannot be uploaded." }, { status: 400 });
  }
  if (files.some(file => !extensions[file.type] || file.size > MAX_IMAGE_BYTES) ||
    files.reduce((sum, file) => sum + file.size, 0) > 4 * MAX_IMAGE_BYTES) {
    return NextResponse.json({ error: "Use JPG, PNG or WebP images up to 1 MB each." }, { status: 400 });
  }
  if (!(await Promise.all(files.map(validImage))).every(Boolean)) {
    return NextResponse.json({ error: "One or more files are not valid JPG, PNG or WebP images." }, { status: 400 });
  }
  let publicUrl: string;
  try { publicUrl = safePublicUrl(urlInput); }
  catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "Enter a valid HTTPS link." }, { status: 400 }); }

  if (editingId) {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(editingId)) {
      return NextResponse.json({ error: "That submission cannot be revised." }, { status: 400 });
    }
    const { data: existing, error: readError } = await supabase.from("spotlight_submissions")
      .select("id,image_paths,public_url,created_at").eq("id", editingId).eq("user_id", user.id).eq("status", "request_changes").maybeSingle();
    if (readError || !existing) return NextResponse.json({ error: "This submission is no longer awaiting changes." }, { status: 409 });
    if (!urlInput && !files.length && (!existing.image_paths || existing.image_paths.length === 0)) {
      return NextResponse.json({ error: "Please add an image or public link before resubmitting." }, { status: 400 });
    }
    if (!urlInput && existing.public_url) publicUrl = existing.public_url;
    const newPaths: string[] = [];
    for (const file of files) {
      const path = `${user.id}/${editingId}/${crypto.randomUUID()}.${extensions[file.type]}`;
      const { data, error } = await supabase.storage.from("spotlight-submissions").upload(path, file, {
        contentType: file.type, cacheControl: "3600", upsert: false,
      });
      if (error || data?.path !== path) {
        if (newPaths.length) await supabase.storage.from("spotlight-submissions").remove(newPaths);
        return NextResponse.json({ error: "Replacement artwork could not be uploaded. Your previous submission is unchanged." }, { status: 500 });
      }
      newPaths.push(path);
    }
    const oldPaths = (existing.image_paths ?? []) as string[];
    const nextPaths = newPaths.length ? newPaths : oldPaths;
    const { data: saved, error: saveError } = await supabase.from("spotlight_submissions").update({
      category, title, public_url: publicUrl, note, image_paths: nextPaths,
      status: "pending", admin_note: "", reviewed_by: null, reviewed_at: null, updated_at: new Date().toISOString(),
    }).eq("id", editingId).eq("user_id", user.id).eq("status", "request_changes").select("id").maybeSingle();
    if (saveError || !saved) {
      if (newPaths.length) await supabase.storage.from("spotlight-submissions").remove(newPaths);
      return NextResponse.json({ error: "Your revised submission could not be saved. The previous version remains available." }, { status: 500 });
    }
    if (newPaths.length && oldPaths.length) {
      const { error: cleanupError } = await supabase.storage.from("spotlight-submissions").remove(oldPaths);
      if (cleanupError) console.error("[spotlight-submission] Replaced artwork cleanup failed", { submissionId: editingId, paths: oldPaths, error: cleanupError.message });
    }
    return NextResponse.json({ submission: {
      id: editingId, category, title, public_url: publicUrl, note, image_urls: [], status: "pending",
      admin_note: "", created_at: existing.created_at, reviewed_at: null,
    } }, { status: 200, headers: { "Cache-Control": "private, no-store" } });
  }

  const { data: submission, error: insertError } = await supabase.from("spotlight_submissions").insert({
    user_id: user.id, category, title, public_url: publicUrl, note, status: "pending", image_paths: [],
  }).select("id").single();
  if (insertError || !submission) return NextResponse.json({ error: "Your submission could not be saved. Please try again." }, { status: 500 });

  const paths: string[] = [];
  for (const file of files) {
    const path = `${user.id}/${submission.id}/${crypto.randomUUID()}.${extensions[file.type]}`;
    const { data, error } = await supabase.storage.from("spotlight-submissions").upload(path, file, {
      contentType: file.type, cacheControl: "3600", upsert: false,
    });
    if (error || data?.path !== path) {
      if (paths.length) await supabase.storage.from("spotlight-submissions").remove(paths);
      await supabase.from("spotlight_submissions").delete().eq("id", submission.id).eq("user_id", user.id);
      return NextResponse.json({ error: "Artwork could not be uploaded. Your submission was not sent for review; please try again." }, { status: 500 });
    }
    paths.push(path);
  }
  const { data: saved, error: saveError } = await supabase.from("spotlight_submissions")
    .update({ image_paths: paths, updated_at: new Date().toISOString() })
    .eq("id", submission.id).eq("user_id", user.id).eq("status", "pending").select("id").maybeSingle();
  if (saveError || !saved) {
    if (paths.length) await supabase.storage.from("spotlight-submissions").remove(paths);
    await supabase.from("spotlight_submissions").delete().eq("id", submission.id).eq("user_id", user.id);
    return NextResponse.json({ error: "Your artwork could not be attached to the submission. Nothing was sent for review." }, { status: 500 });
  }
  return NextResponse.json({ submission: {
    id: submission.id, category, title, public_url: publicUrl, note, image_urls: [], status: "pending",
    admin_note: "", created_at: new Date().toISOString(), reviewed_at: null,
  } }, { status: 201, headers: { "Cache-Control": "private, no-store" } });
}
