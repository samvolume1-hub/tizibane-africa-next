"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

const siteUrl = () =>
  (process.env.NEXT_PUBLIC_SITE_URL || "https://tizibane-africa-next.onrender.com").replace(/\/+$/, "");

function logRecoveryEvent(event: string, requestId: string, details: Record<string, string | null> = {}) {
  console.info(JSON.stringify({ source: "tizibane-auth-flow", event, requestId, ...details, timestamp: new Date().toISOString() }));
}

export async function requestPasswordReset(data: FormData) {
  const email = String(data.get("email") ?? "").trim().toLowerCase();

  if (!email) {
    redirect("/auth/forgot-password?error=Enter%20the%20email%20address%20on%20your%20TIZIBANE%20account");
  }
  const requestId = crypto.randomUUID();
  logRecoveryEvent("password_recovery_started", requestId);

  let supabase;
  try {
    supabase = await createClient();
  } catch (error) {
    logRecoveryEvent("password_recovery_client_failed", requestId, { errorType: error instanceof Error ? error.name : "UnknownError" });
    redirect("/auth/forgot-password?error=Password%20recovery%20is%20temporarily%20unavailable.%20Please%20try%20again");
  }

  const redirectTo = new URL("/auth/confirm", siteUrl());
  redirectTo.searchParams.set("next", "/auth/reset-password");
  redirectTo.searchParams.set("type", "recovery");

  let resetResult;
  try {
    resetResult = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: redirectTo.toString(),
    });
  } catch (error) {
    logRecoveryEvent("password_recovery_request_failed", requestId, { errorType: error instanceof Error ? error.name : "UnknownError" });
    redirect("/auth/forgot-password?error=We%20could%20not%20reach%20the%20email%20service.%20Please%20try%20again");
  }
  const { error } = resetResult;
  logRecoveryEvent(error ? "password_recovery_rejected" : "password_recovery_accepted", requestId, { errorCode: error?.code ?? null });

  if (error) {
    redirect("/auth/forgot-password?error=We%20could%20not%20send%20the%20recovery%20email%20right%20now.%20Please%20wait%20a%20moment%20and%20try%20again");
  }

  // Supabase deliberately returns the same result for known and unknown
  // addresses. Keep this response neutral to prevent account enumeration.
  redirect("/auth/forgot-password?sent=1");
}

export async function updateRecoveredPassword(data: FormData) {
  const password = String(data.get("password") ?? "");
  const confirmation = String(data.get("confirmPassword") ?? "");

  if (password.length < 8) {
    redirect("/auth/reset-password?error=Your%20new%20password%20must%20be%20at%20least%208%20characters");
  }
  if (password !== confirmation) {
    redirect("/auth/reset-password?error=The%20passwords%20do%20not%20match");
  }

  let supabase;
  try {
    supabase = await createClient();
  } catch {
    redirect("/auth/forgot-password?error=Your%20recovery%20session%20has%20expired.%20Please%20request%20a%20new%20link");
  }

  let userResult;
  try {
    userResult = await supabase.auth.getUser();
  } catch (error) {
    logRecoveryEvent("password_recovery_session_check_failed", crypto.randomUUID(), { errorType: error instanceof Error ? error.name : "UnknownError" });
    redirect("/auth/forgot-password?error=Your%20recovery%20session%20could%20not%20be%20verified.%20Please%20request%20a%20new%20link");
  }
  const { data: { user }, error: userError } = userResult;

  if (userError || !user) {
    redirect("/auth/forgot-password?error=Your%20recovery%20link%20is%20invalid%20or%20has%20expired.%20Please%20request%20a%20new%20one");
  }

  let updateResult;
  try {
    updateResult = await supabase.auth.updateUser({ password });
  } catch (error) {
    logRecoveryEvent("password_update_request_failed", crypto.randomUUID(), { errorType: error instanceof Error ? error.name : "UnknownError" });
    redirect("/auth/reset-password?error=We%20could%20not%20reach%20the%20account%20service.%20Please%20try%20again");
  }
  const { error } = updateResult;
  if (error) {
    redirect("/auth/reset-password?error=We%20could%20not%20update%20your%20password.%20Please%20check%20the%20password%20and%20try%20again");
  }

  redirect("/login?message=Your%20password%20has%20been%20updated.%20Sign%20in%20with%20your%20new%20password");
}
