"use client";

import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { useRouter } from "next/navigation";

type Review = {
  id: string; title: string; companyName: string; category: string; body: string;
  sourceUrl: string | null; sourceChannelUrl: string | null; expiresAt: string | null; status: string; isPinned: boolean;
  imageUrls: string[]; updatedAt: string;
};

const MAX_BYTES = 1024 * 1024;

export function SpotlightEditForm({ review }: { review: Review }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [individualFiles, setIndividualFiles] = useState<(File | null)[]>([null, null, null, null]);
  const [allFiles, setAllFiles] = useState<File[]>([]);
  const [title, setTitle] = useState(review.title);
  const [companyName, setCompanyName] = useState(review.companyName);
  const [category, setCategory] = useState(review.category);
  const [body, setBody] = useState(review.body);
  const [sourceUrl, setSourceUrl] = useState(review.sourceUrl ?? "");
  const [sourceChannelUrl, setSourceChannelUrl] = useState(review.sourceChannelUrl ?? "");
  const [expiresOn, setExpiresOn] = useState(review.expiresAt ? review.expiresAt.slice(0, 10) : "");
  const [status, setStatus] = useState(review.status);
  const [isPinned, setIsPinned] = useState(review.isPinned);
  const [savedUpdatedAt, setSavedUpdatedAt] = useState(review.updatedAt);
  const [baseline, setBaseline] = useState(() => ({
    title: review.title, companyName: review.companyName, category: review.category, body: review.body,
    sourceUrl: review.sourceUrl ?? "", sourceChannelUrl: review.sourceChannelUrl ?? "", expiresOn: review.expiresAt ? review.expiresAt.slice(0, 10) : "",
    status: review.status, isPinned: review.isPinned,
  }));
  const hasUnsavedChanges = title !== baseline.title || companyName !== baseline.companyName || category !== baseline.category ||
    body !== baseline.body || sourceUrl !== baseline.sourceUrl || sourceChannelUrl !== baseline.sourceChannelUrl || expiresOn !== baseline.expiresOn ||
    status !== baseline.status || isPinned !== baseline.isPinned || individualFiles.some(Boolean) || allFiles.length > 0;
  const [previewUrls, setPreviewUrls] = useState<(string | null)[]>([]);
  const [allPreviewUrls, setAllPreviewUrls] = useState<string[]>([]);
  useEffect(() => {
    const urls = individualFiles.map(file => file ? URL.createObjectURL(file) : null);
    setPreviewUrls(urls);
    return () => urls.forEach(url => { if (url) URL.revokeObjectURL(url); });
  }, [individualFiles]);
  useEffect(() => {
    const urls = allFiles.map(file => URL.createObjectURL(file));
    setAllPreviewUrls(urls);
    return () => urls.forEach(url => URL.revokeObjectURL(url));
  }, [allFiles]);
  useEffect(() => {
    if (review.updatedAt === savedUpdatedAt) return;
    if (hasUnsavedChanges) {
      setError("Another administrator has updated this post. Your unsaved edits are preserved; reload the latest version before saving.");
      return;
    }
    const nextBaseline = {
      title: review.title, companyName: review.companyName, category: review.category, body: review.body,
      sourceUrl: review.sourceUrl ?? "", sourceChannelUrl: review.sourceChannelUrl ?? "", expiresOn: review.expiresAt ? review.expiresAt.slice(0, 10) : "",
      status: review.status, isPinned: review.isPinned,
    };
    setSavedUpdatedAt(review.updatedAt);
    setBaseline(nextBaseline);
    setTitle(nextBaseline.title); setCompanyName(nextBaseline.companyName); setCategory(nextBaseline.category);
    setBody(nextBaseline.body); setSourceUrl(nextBaseline.sourceUrl); setSourceChannelUrl(nextBaseline.sourceChannelUrl); setExpiresOn(nextBaseline.expiresOn);
    setStatus(nextBaseline.status); setIsPinned(nextBaseline.isPinned);
    setIndividualFiles([null, null, null, null]); setAllFiles([]);
    setMessage("A newer saved version was loaded.");
    setError("");
  }, [review, savedUpdatedAt, hasUnsavedChanges]);
  useEffect(() => {
    if (!open || !hasUnsavedChanges) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [open, hasUnsavedChanges]);

  function chooseIndividual(index: number, event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    setAllFiles([]);
    setIndividualFiles(current => current.map((item, slot) => slot === index ? file : item));
    setError(""); setMessage(file ? `Image ${index + 1} selected. Save changes to replace it.` : "");
  }

  function chooseAll(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    setIndividualFiles([null, null, null, null]);
    setAllFiles(files);
    setError("");
    setMessage(files.length === 4 ? "Four replacement images selected." : `Select exactly four images (you selected ${files.length}).`);
  }

  function reloadLatestSavedVersion() {
    if (hasUnsavedChanges && !window.confirm("Discard your unsaved Spotlight changes and load the latest saved version?")) return;
    const nextBaseline = {
      title: review.title, companyName: review.companyName, category: review.category, body: review.body,
      sourceUrl: review.sourceUrl ?? "", sourceChannelUrl: review.sourceChannelUrl ?? "", expiresOn: review.expiresAt ? review.expiresAt.slice(0, 10) : "",
      status: review.status, isPinned: review.isPinned,
    };
    setBaseline(nextBaseline);
    setSavedUpdatedAt(review.updatedAt);
    setTitle(nextBaseline.title); setCompanyName(nextBaseline.companyName); setCategory(nextBaseline.category);
    setBody(nextBaseline.body); setSourceUrl(nextBaseline.sourceUrl); setSourceChannelUrl(nextBaseline.sourceChannelUrl); setExpiresOn(nextBaseline.expiresOn);
    setStatus(nextBaseline.status); setIsPinned(nextBaseline.isPinned);
    setIndividualFiles([null, null, null, null]); setAllFiles([]);
    setError("");
    setMessage("Latest saved Spotlight version loaded.");
    router.refresh();
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (!title.trim() || title.trim().length < 3 || !body.trim() || body.trim().length < 20 || !expiresOn) {
      setError("Complete the title, feature text and expiry date before saving."); return;
    }
    if (allFiles.length && allFiles.length !== 4) { setError("Choose exactly four images when replacing all images."); return; }
    const files = allFiles.length ? allFiles : individualFiles.filter((file): file is File => Boolean(file));
    if (files.some(file => !["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size === 0 || file.size > MAX_BYTES)) {
      setError("Use JPG, PNG or WebP images up to 1 MB each."); return;
    }
    setBusy(true); setError(""); setMessage("Saving your Spotlight changes…");
    try {
      const data = new FormData();
      data.set("id", review.id);
      data.set("expected_updated_at", savedUpdatedAt);
      data.set("title", title.trim());
      data.set("company_name", companyName.trim());
      data.set("category", category.trim());
      data.set("body", body.trim());
      data.set("source_url", sourceUrl.trim());
      data.set("source_channel_url", sourceChannelUrl.trim());
      data.set("expires_on", expiresOn);
      data.set("status", status);
      data.set("is_pinned", isPinned ? "on" : "off");
      if (allFiles.length === 4) {
        data.set("replace_all_images", "true");
        allFiles.forEach(file => data.append("images", file));
      } else {
        individualFiles.forEach((file, index) => { if (file) data.set(`image_${index}`, file); });
      }
      const response = await fetch("/api/spotlight-official", {
        method: "PUT", body: data, headers: { Accept: "application/json" },
      });
      const result = await response.json() as { success?: boolean; error?: string; warning?: string; updatedAt?: string };
      if (!response.ok || !result.success) throw new Error(result.error || "The Spotlight feature could not be updated.");
      const nextBaseline = {
        title: title.trim(), companyName: companyName.trim(), category: category.trim(), body: body.trim(),
        sourceUrl: sourceUrl.trim(), sourceChannelUrl: sourceChannelUrl.trim(), expiresOn, status, isPinned,
      };
      setBaseline(nextBaseline);
      if (result.updatedAt) setSavedUpdatedAt(result.updatedAt);
      setMessage(result.warning || "Spotlight saved successfully. The latest content is now loaded.");
      setIndividualFiles([null, null, null, null]); setAllFiles([]);
      router.refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The Spotlight could not be saved. Please try again.");
      setMessage("");
    } finally { setBusy(false); }
  }

  return <section className="premium-admin-form" style={{ marginTop: 12 }}>
    <div className="premium-admin-actions">
      <button type="button" className="btn" onClick={() => { if (open && hasUnsavedChanges && !window.confirm("You have unsaved Spotlight changes. Close without saving?")) return; setOpen(value => !value); }} aria-expanded={open}>
        {open ? "Close editor" : "Edit Spotlight"}
      </button>
      <button type="button" className="btn" onClick={reloadLatestSavedVersion}>Refresh saved content</button>
    </div>
    {open && <form onSubmit={save} className="premium-listing-form" style={{ marginTop: 14 }}>
      <label>Feature title<input required minLength={3} maxLength={140} value={title} onChange={event => setTitle(event.target.value)}/></label>
      <label>Company name<input required minLength={2} maxLength={100} value={companyName} onChange={event => setCompanyName(event.target.value)}/></label>
      <label>Category<input required minLength={2} maxLength={60} value={category} onChange={event => setCategory(event.target.value)}/></label>
      <label>Original source link<input type="url" pattern="https://.*" maxLength={1000} value={sourceUrl} onChange={event => setSourceUrl(event.target.value)} placeholder="Optional HTTPS video / source link"/></label>
      <label>YouTube channel link<input type="url" pattern="https://.*" maxLength={1000} value={sourceChannelUrl} onChange={event => setSourceChannelUrl(event.target.value)} placeholder="Optional channel link for Subscribe"/></label>
      <label className="premium-form-full">Feature text<textarea required minLength={20} maxLength={5000} rows={6} value={body} onChange={event => setBody(event.target.value)}/></label>
      <label>Expiry date<input required type="date" value={expiresOn} onChange={event => setExpiresOn(event.target.value)}/></label>
      <label>Publishing status<select value={status} onChange={event => setStatus(event.target.value)}><option value="draft">Draft</option><option value="published">Published</option><option value="archived">Archived</option></select></label>
      <label><input type="checkbox" checked={isPinned} onChange={event => setIsPinned(event.target.checked)}/> Pin as featured</label>
      <div className="premium-form-full">
        <strong>Current four images</strong>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(120px,1fr))", gap: 12, marginTop: 10 }}>
          {[0,1,2,3].map(index => <div key={index}>
            <img src={previewUrls[index] ?? allPreviewUrls[index] ?? review.imageUrls[index] ?? ""} alt={`Spotlight image ${index + 1} preview`} style={{ width: "100%", aspectRatio: "4 / 3", objectFit: "cover", borderRadius: 10, background: "var(--surface-secondary,#eee)" }}/>
            <label>Replace image {index + 1}<input type="file" accept="image/jpeg,image/png,image/webp" onChange={event => chooseIndividual(index, event)}/>{(individualFiles[index] || (allFiles.length === 4 && allFiles[index])) && <small role="status">Replacement selected · {(individualFiles[index] || allFiles[index]).name}</small>}</label>
          </div>)}
        </div>
      </div>
      <label className="premium-form-full">Or replace all four images together<input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={chooseAll}/><small>Select exactly four JPG, PNG or WebP images. Each must be 1 MB or less.</small></label>
      <div className="premium-admin-actions premium-form-full">
        <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? "Saving…" : "Save Spotlight changes"}</button>
        <button type="button" className="btn" disabled={busy} onClick={reloadLatestSavedVersion}>Reload latest saved version</button>
      </div>
      {hasUnsavedChanges && <p className="premium-form-full" role="status">You have unsaved changes.</p>}
      {message && <p role="status" className="premium-form-full">{message}</p>}
      {error && <p role="alert" className="premium-form-full">{error}</p>}
    </form>}
  </section>;
}

export function SpotlightRefreshButton() {
  const router = useRouter();
  return <button type="button" className="btn" onClick={() => router.refresh()}>Refresh official Spotlight list</button>;
}
