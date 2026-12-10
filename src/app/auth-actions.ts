"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

const MAX_PHOTO_BYTES = 2 * 1024 * 1024;
const MAX_POST_CHARS = 3000;
const MIME_TO_EXTENSION: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

function authEmailFailure(error: { code?: string; message?: string }, fallback: string) {
  const code = error.code ?? "";
  const message = (error.message ?? "").toLowerCase();

  if (code === "email_address_not_authorized" || message.includes("email address not authorized")) {
    return "Email delivery is not configured for this address yet. TIZIBANE needs its own verified Auth email sender before this address can receive confirmation messages.";
  }
  if (code === "over_email_send_rate_limit" || code === "over_request_rate_limit") {
    return "Too many email requests were made. Please wait a little while before requesting another message.";
  }
  if (code === "signup_disabled") {
    return "New account registration is temporarily unavailable. Please try again later.";
  }
  if (code === "weak_password") {
    return "Choose a stronger password and try again.";
  }
  return fallback;
}

function redirectWithError(path: string, message: string): never {
  redirect(`${path}?error=${encodeURIComponent(message)}`);
}

export async function signIn(data: FormData) {
  const email = String(data.get("email") ?? "").trim().toLowerCase();
  const password = String(data.get("password") ?? "");
  if (!email || !password) redirectWithError("/login", "Enter your email and password.");

  let supabase;
  try {
    supabase = await createClient();
  } catch {
    redirectWithError("/login", "Authentication is temporarily unavailable. Please try again.");
  }

  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error?.code === "email_not_confirmed") {
    redirectWithError("/login", "Please confirm your email first. Use the resend option below.");
  }
  if (error) {
    redirectWithError(
      "/login",
      error.code === "invalid_credentials"
        ? "The email and password do not match. If you have not confirmed your email, request a fresh confirmation message below."
        : "Sign-in could not be completed. Please check your details and try again.",
    );
  }
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirectWithError("/login", "Could not verify your sign-in session. Please try again.");
  const { data: isPlatformAdmin } = await supabase.rpc("is_current_platform_admin");
  if (isPlatformAdmin) redirect("/home/premium/admin?welcome=1");
  redirect("/home?welcome=1");
}

export async function signUp(data: FormData) {
  const name = String(data.get("name") ?? "").trim();
  const email = String(data.get("email") ?? "").trim().toLowerCase();
  const password = String(data.get("password") ?? "");
  if (!name || !email || password.length < 8) {
    redirectWithError("/signup", "Enter your name and email. Password must be at least 8 characters.");
  }

  let supabase;
  try {
    supabase = await createClient();
  } catch {
    redirectWithError("/signup", "Authentication is temporarily unavailable. Please try again.");
  }

  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://tizibane-africa-next.onrender.com").replace(/\/+$/, "");
  const { data: signup, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      // Keep both keys until every deployed profile trigger has been verified.
      data: { display_name: name, full_name: name },
      emailRedirectTo: `${siteUrl}/auth/confirm?next=/home`,
    },
  });

  if (error) {
    redirectWithError("/signup", authEmailFailure(error, "Account creation could not be completed. Please try again."));
  }
  if (!signup.user) {
    redirectWithError("/signup", "TIZIBANE could not confirm that your account was created. Please try again.");
  }

  // Supabase intentionally returns a user with no identities for an already
  // registered address when email confirmations are enabled. Do not tell that
  // person a second account was created.
  if (signup.user.identities?.length === 0) {
    redirect("/signup?message=If%20this%20address%20already%20has%20a%20TIZIBANE%20account,%20sign%20in%20or%20request%20a%20fresh%20confirmation%20email.");
  }

  if (signup.session) {
    const { data: isPlatformAdmin } = await supabase.rpc("is_current_platform_admin");
    if (isPlatformAdmin) redirect("/home/premium/admin?welcome=1");
    redirect("/home?welcome=1");
  }

  redirect("/signup/success");
}

export async function resendConfirmation(data: FormData) {
  const email = String(data.get("email") ?? "").trim().toLowerCase();
  if (!email) redirectWithError("/login", "Enter your email address first.");

  let supabase;
  try {
    supabase = await createClient();
  } catch {
    redirectWithError("/login", "Authentication is temporarily unavailable. Please try again.");
  }

  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://tizibane-africa-next.onrender.com").replace(/\/+$/, "");
  const { error } = await supabase.auth.resend({
    type: "signup",
    email,
    options: {
      emailRedirectTo: `${siteUrl}/auth/confirm?next=/home`,
    },
  });

  if (error) {
    redirectWithError("/login", authEmailFailure(error, "Could not request a new confirmation email. Please try again."));
  }

  redirect("/login?message=If%20this%20account%20needs%20confirmation,%20Supabase%20accepted%20the%20request.%20Check%20your%20inbox%20and%20spam%20folder.");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}

export async function createPost(data: FormData) {
  const body = String(data.get("body") ?? "").trim();
  const visibility = String(data.get("visibility") ?? "public");
  const photo = data.get("photo");
  const hasPhoto = photo instanceof File && photo.size > 0;

  if (!body && !hasPhoto) redirect("/home?error=Write%20an%20update%20or%20choose%20a%20photo");
  if (body.length > MAX_POST_CHARS) redirect("/home?error=Keep%20your%20post%20under%203000%20characters");
  if (!["public", "friends", "private"].includes(visibility)) {
    redirect("/home?error=Choose%20a%20valid%20audience");
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  let photoPath: string | null = null;
  if (hasPhoto && photo instanceof File) {
    const extension = MIME_TO_EXTENSION[photo.type];
    if (!extension) redirect("/home?error=Choose%20a%20JPG,%20PNG%20or%20WebP%20photo");
    if (photo.size > MAX_PHOTO_BYTES) redirect("/home?error=Photos%20must%20be%202%20MB%20or%20smaller");

    const objectPath = `${user.id}/posts/${crypto.randomUUID()}.${extension}`;
    const { data: uploaded, error: uploadError } = await supabase.storage
      .from("community-photos")
      .upload(objectPath, photo, {
        contentType: photo.type,
        cacheControl: "3600",
        upsert: false,
      });
    if (uploadError || !uploaded?.path) {
      redirect("/home?error=Your%20photo%20could%20not%20be%20uploaded.%20Please%20try%20again");
    }
    photoPath = uploaded.path;
  }

  const { error } = await supabase.from("posts").insert({
    author_id: user.id,
    body,
    visibility,
    photo_path: photoPath,
  });

  if (error) {
    if (photoPath) await supabase.storage.from("community-photos").remove([photoPath]);
    redirect("/home?error=Your%20post%20could%20not%20be%20shared.%20Please%20try%20again");
  }

  revalidatePath("/home");
  redirect(photoPath ? "/home?posted=photo" : "/home?posted=1");
}
