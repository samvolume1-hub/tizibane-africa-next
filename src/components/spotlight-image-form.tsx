"use client";

import { useEffect, useRef, useState, type FormEvent, type ChangeEvent, type ReactNode } from "react";
import styles from "./spotlight-hub.module.css";

const MAX_IMAGE_BYTES = 1024 * 1024;
const MAX_EDGE = 1600;
const MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const QUALITY_STEPS = [0.88, 0.8, 0.72, 0.64, 0.56] as const;

type Props = { children: ReactNode };
type Preview = { url: string; name: string; size: number };

function formatSize(bytes: number) { return `${(bytes / (1024 * 1024)).toFixed(2)} MB`; }

async function encodeWebp(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => {
      if (!blob || blob.type !== "image/webp") {
        reject(new Error("This browser could not prepare the image. Please try a recent browser."));
        return;
      }
      resolve(blob);
    }, "image/webp", quality);
  });
}

async function prepareImage(file: File): Promise<File> {
  if (!MIME_TYPES.has(file.type)) throw new Error(`${file.name}: use JPG, PNG or WebP only.`);
  if (typeof createImageBitmap !== "function") {
    if (file.size <= MAX_IMAGE_BYTES) return file;
    throw new Error("This browser cannot optimize images. Please use an up-to-date browser.");
  }
  const bitmap = await createImageBitmap(file);
  try {
    if (file.size <= MAX_IMAGE_BYTES && Math.max(bitmap.width, bitmap.height) <= MAX_EDGE) return file;
    let scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
    for (let pass = 0; pass < 5; pass += 1) {
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const context = canvas.getContext("2d");
      if (!context) throw new Error(`${file.name}: image preparation failed.`);
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      for (const quality of QUALITY_STEPS) {
        const blob = await encodeWebp(canvas, quality);
        if (blob.size <= MAX_IMAGE_BYTES) {
          return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".webp", { type: "image/webp", lastModified: Date.now() });
        }
      }
      scale *= 0.82;
    }
    throw new Error(`${file.name}: it could not be reduced below 1 MB. Please choose a smaller image.`);
  } finally { bitmap.close(); }
}

export function SpotlightImageForm({ children }: Props) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("Add 1–4 images. Each will be optimized to 1 MB or less.");
  const [previews, setPreviews] = useState<Preview[]>([]);
  const formRef = useRef<HTMLFormElement | null>(null);

  useEffect(() => () => previews.forEach(preview => URL.revokeObjectURL(preview.url)), [previews]);

  function onChange(event: ChangeEvent<HTMLFormElement>) {
    const target = event.target;
    if (!(target instanceof HTMLInputElement) || target.type !== "file") return;
    const files = Array.from(target.files ?? []);
    setPreviews(files.map(file => ({ url: URL.createObjectURL(file), name: file.name, size: file.size })));
    if (!files.length) setMessage("Add 1–4 images. Each will be optimized to 1 MB or less.");
    else if (files.length > 4) setMessage("Choose no more than four images.");
    else if (files.some(file => !MIME_TYPES.has(file.type))) setMessage("One or more files are not JPG, PNG or WebP.");
    else setMessage(`${files.length} image${files.length === 1 ? "" : "s"} selected. They will be optimized and checked before upload.`);
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const input = form.querySelector<HTMLInputElement>('input[type="file"][name="images"]');
    const files = Array.from(input?.files ?? []);
    if (files.length < 1 || files.length > 4) { setMessage("Please add between 1 and 4 images before saving this Spotlight."); return; }
    if (files.some(file => !MIME_TYPES.has(file.type))) { setMessage("Use JPG, PNG or WebP images only."); return; }
    setBusy(true);
    const submitButtons = Array.from(form.querySelectorAll<HTMLButtonElement>('button[type="submit"]'));
    submitButtons.forEach(button => { button.disabled = true; });
    setMessage(`Optimizing ${files.length} Spotlight image${files.length === 1 ? "" : "s"}…`);
    try {
      const optimized: File[] = [];
      for (const file of files) {
        const prepared = await prepareImage(file);
        if (prepared.size > MAX_IMAGE_BYTES) throw new Error(`${file.name}: maximum size is 1 MB per image.`);
        optimized.push(prepared);
      }
      const transfer = new DataTransfer();
      optimized.forEach(file => transfer.items.add(file));
      if (input) input.files = transfer.files;
      setPreviews(optimized.map(file => ({ url: URL.createObjectURL(file), name: file.name, size: file.size })));
      setMessage(`All ${optimized.length} image${optimized.length === 1 ? " is" : "s are"} within the 1 MB limit. Saving your Spotlight…`);
      const payload = new FormData(form);
      const expiryField = form.querySelector<HTMLInputElement>('input[name="expires_on"]');
      if (expiryField?.value) {
        const localEndOfDay = new Date(`${expiryField.value}T23:59:59.999`);
        if (Number.isFinite(localEndOfDay.getTime())) payload.set("expires_at_utc", localEndOfDay.toISOString());
      }
      const response = await fetch("/api/spotlight-official", { method: "POST", body: payload, headers: { Accept: "application/json" } });
      const result = await response.json() as { success?: boolean; error?: string };
      if (!response.ok || !result.success) throw new Error(result.error || "The Spotlight feature could not be saved.");
      window.location.assign("/home/premium/admin?spotlight=company-created");
    } catch (reason) {
      setBusy(false);
      submitButtons.forEach(button => { button.disabled = false; });
      setMessage(reason instanceof Error ? reason.message : "The images could not be prepared. Please try again.");
    }
  }

  return <form ref={formRef} className="premium-listing-form" onSubmit={onSubmit} onChange={onChange}>
    {children}
    <div className="premium-admin-actions premium-form-full" style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
      <button type="button" className="btn" onClick={() => formRef.current?.querySelector<HTMLInputElement>('input[type="file"][name="images"]')?.click()}>
        Reupload four images
      </button>
      <button type="submit" className="btn btn-primary" disabled={busy}>
        {busy ? "Uploading and submitting…" : "Submit official feature"}
      </button>
    </div>
    {previews.length > 0 && <div className={styles.spotlightUploadPreviews} aria-label="Selected Spotlight image previews">
      {previews.map((preview, index) => <div className={styles.spotlightUploadPreview} key={preview.url}>
        <img src={preview.url} alt={`Spotlight image ${index + 1} preview`}/>
        <span>Image {index + 1} · {formatSize(preview.size)}</span>
        <button type="button" className={styles.spotlightUploadRemove} aria-label={`Remove image ${index + 1}`} onClick={() => {
          const input = formRef.current?.querySelector<HTMLInputElement>('input[type="file"][name="images"]');
          if (!input) return;
          const transfer = new DataTransfer();
          Array.from(input.files ?? []).forEach((file, fileIndex) => { if (fileIndex !== index) transfer.items.add(file); });
          input.files = transfer.files;
          setPreviews(current => current.filter((_, fileIndex) => fileIndex !== index));
          setMessage(transfer.files.length ? `${transfer.files.length} image(s) selected.` : "Add 1–4 images. Each will be optimized to 1 MB or less.");
        }}>Remove</button>
      </div>)}
    </div>}
    <p className={styles.spotlightUploadStatus} role="status" aria-live="polite">{message}</p>
  </form>;
}
