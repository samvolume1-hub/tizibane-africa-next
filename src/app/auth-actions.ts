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

// Diagnostic events intentionally exclude emails, passwords, tokens, and user IDs.
function logAuthEvent(event: string, requestId: string, details: Record<string, string | number | boolean | null> = {}) {
  console.info(JSON.stringify({ source: "tizibane-auth-flow", event, requestId, ...details, timestamp: new Date().toISOString() }));
}

export async function signIn(data: FormData) {
  const email = String(data.get("email") ?? "").trim().toLowerCase();
  const password = String(data.get("password") ?? "");
  if (!email || !password) redirectWithError("/login", "Enter your email and password.");
  const requestId = crypto.randomUUID();
  logAuthEvent("sign_in_started", requestId);

  let supabase;
  try {
    supabase = await createClient();
  } catch (error) {
    logAuthEvent("sign_in_client_failed", requestId, { errorType: error instanceof Error ? error.name : "UnknownError" });
    redirectWithError("/login", "Authentication is temporarily unavailable. Please try again.");
  }

  let signInResult;
  try {
    signInResult = await supabase.auth.signInWithPassword({ email, password });
  } catch (error) {
    logAuthEvent("sign_in_request_failed", requestId, { errorType: error instanceof Error ? error.name : "UnknownError" });
    redirectWithError("/login", "We could not reach the sign-in service. Please try again.");
  }
  const { error } = signInResult;
  logAuthEvent(error ? "sign_in_rejected" : "sign_in_accepted", requestId, { errorCode: error?.code ?? null });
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
  let userResult;
  try {
    userResult = await supabase.auth.getUser();
  } catch (error) {
    logAuthEvent("sign_in_session_check_failed", requestId, { errorType: error instanceof Error ? error.name : "UnknownError" });
    redirectWithError("/login", "Your sign-in could not be verified. Please try again.");
  }
  const { data: { user } } = userResult;
  if (!user) redirectWithError("/login", "Could not verify your sign-in session. Please try again.");

  let adminResult;
  try {
    adminResult = await supabase.rpc("is_current_platform_admin");
  } catch (error) {
    logAuthEvent("sign_in_admin_check_failed", requestId, { errorType: error instanceof Error ? error.name : "UnknownError" });
    redirect("/home?welcome=1");
  }
  if (adminResult.data) redirect("/home/premium/admin?welcome=1");
  redirect("/home?welcome=1");
}

export async function signUp(data: FormData) {
  const name = String(data.get("name") ?? "").trim();
  const email = String(data.get("email") ?? "").trim().toLowerCase();
  const password = String(data.get("password") ?? "");
  if (!name || !email || password.length < 8) {
    redirectWithError("/signup", "Enter your name and email. Password must be at least 8 characters.");
  }
  const requestId = crypto.randomUUID();
  logAuthEvent("sign_up_started", requestId);

  let supabase;
  try {
    supabase = await createClient();
  } catch (error) {
    logAuthEvent("sign_up_client_failed", requestId, { errorType: error instanceof Error ? error.name : "UnknownError" });
    redirectWithError("/signup", "Authentication is temporarily unavailable. Please try again.");
  }

  // A guest is not converted into a member account. End the temporary
  // anonymous identity first, then use the existing email-confirmation flow.
  let guestSessionCheckFailed = false;
  let guestSessionFailureCode: string | null = null;
  try {
    const { data: { user: existingUser } } = await supabase.auth.getUser();
    if (existingUser?.is_anonymous) {
      const { error: guestSignOutError } = await supabase.auth.signOut();
      if (guestSignOutError) {
        guestSessionCheckFailed = true;
        guestSessionFailureCode = guestSignOutError.code ?? null;
      } else {
        logAuthEvent("guest_session_closed_for_registration", requestId);
      }
    }
  } catch (error) {
    guestSessionCheckFailed = true;
    logAuthEvent("guest_session_check_failed", requestId, { errorType: error instanceof Error ? error.name : "UnknownError" });
  }
  if (guestSessionCheckFailed) {
    logAuthEvent("guest_session_signout_failed", requestId, { errorCode: guestSessionFailureCode });
    redirectWithError("/signup", "We could not safely close your guest preview. Please try again.");
  }

  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://tizibane-africa-next.onrender.com").replace(/\/+$/, "");
  let signupResult;
  try {
    signupResult = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { display_name: name, full_name: name },
        emailRedirectTo: `${siteUrl}/auth/confirm?next=/home`,
      },
    });
  } catch (error) {
    logAuthEvent("sign_up_request_failed", requestId, { errorType: error instanceof Error ? error.name : "UnknownError" });
    redirectWithError("/signup", "We could not reach the registration service. Please try again.");
  }
  const { data: signup, error } = signupResult;
  logAuthEvent(error ? "sign_up_rejected" : "sign_up_accepted", requestId, {
    errorCode: error?.code ?? null,
    hasUser: Boolean(signup?.user),
    hasSession: Boolean(signup?.session),
    identitiesCount: signup?.user?.identities?.length ?? null,
  });

  if (error) {
    redirectWithError("/signup", authEmailFailure(error, "Account creation could not be completed. Please try again."));
  }
  if (!signup.user) {
    redirectWithError("/signup", "TIZIBANE could not confirm that your account was created. Please try again.");
  }

  if (signup.session) {
    let isPlatformAdmin = false;
    try {
      const { data, error: adminCheckError } = await supabase.rpc("is_current_platform_admin");
      isPlatformAdmin = !adminCheckError && Boolean(data);
    } catch (error) {
      logAuthEvent("sign_up_admin_check_failed", requestId, { errorType: error instanceof Error ? error.name : "UnknownError" });
    }
    // Next.js redirect() throws internally. Keep it outside the try/catch so
    // an intentional admin redirect is not mistaken for an RPC failure.
    if (isPlatformAdmin) redirect("/home/premium/admin?welcome=1");
    redirect("/home?welcome=1");
  }

  redirect("/signup/success");
}

export async function resendConfirmation(data: FormData) {
  const email = String(data.get("email") ?? "").trim().toLowerCase();
  if (!email) redirectWithError("/login", "Enter your email address first.");
  const requestId = crypto.randomUUID();
  logAuthEvent("resend_confirmation_started", requestId);

  let supabase;
  try {
    supabase = await createClient();
  } catch (error) {
    logAuthEvent("resend_confirmation_client_failed", requestId, { errorType: error instanceof Error ? error.name : "UnknownError" });
    redirectWithError("/login", "Authentication is temporarily unavailable. Please try again.");
  }

  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://tizibane-africa-next.onrender.com").replace(/\/+$/, "");
  let resendResult;
  try {
    resendResult = await supabase.auth.resend({
      type: "signup",
      email,
      options: { emailRedirectTo: `${siteUrl}/auth/confirm?next=/home` },
    });
  } catch (error) {
    logAuthEvent("resend_confirmation_request_failed", requestId, { errorType: error instanceof Error ? error.name : "UnknownError" });
    redirectWithError("/login", "We could not reach the email service. Please try again.");
  }
  const { error } = resendResult;
  logAuthEvent(error ? "resend_confirmation_rejected" : "resend_confirmation_accepted", requestId, { errorCode: error?.code ?? null });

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
