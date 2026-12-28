"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { GUEST_ENTRY_DESTINATIONS, isGuestDestination } from "@/lib/guest-access";

export async function startGuestSession(formData: FormData) {
  const destinationParam = String(formData.get("destination") ?? "");
  if (!isGuestDestination(destinationParam)) redirect("/guest/register?reason=invalid");
  const destination = destinationParam;
  const destinationRoute = GUEST_ENTRY_DESTINATIONS[destination].route;

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  // Permanent members keep their account and go straight to the requested area.
  if (user && !user.is_anonymous) redirect(destinationRoute);

  // Production guest creation fails closed until Turnstile is configured.
  if (!user && process.env.NODE_ENV === "production" && !process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY) {
    redirect("/guest/register?reason=unavailable");
  }

  // Only a deliberate POST can create an anonymous identity. A GET request
  // never creates a guest account, so link previews and crawlers are harmless.
  if (!user) {
    const captchaToken = String(formData.get("captchaToken") ?? "");
    if (process.env.NODE_ENV === "production" && !captchaToken) {
      redirect("/guest/register?reason=captcha");
    }
    const signInResult = captchaToken
      ? await supabase.auth.signInAnonymously({ options: { captchaToken } })
      : await supabase.auth.signInAnonymously();

    if (signInResult.error || !signInResult.data.user?.is_anonymous) {
      const authError = signInResult.error;
      const reason = authError && (
        authError.message.toLowerCase().includes("captcha")
        || authError.code?.toLowerCase().includes("captcha")
      ) ? "captcha" : "unavailable";
      redirect(`/guest/register?reason=${reason}`);
    }
  }

  // Every entry point creates the same two-hour community preview. The visitor
  // can move between approved public sections, but cannot access member routes.
  const { data: boundDestination, error: bindingError } = await supabase.rpc(
    "create_guest_access_session",
    { p_destination: "community" },
  );

  if (bindingError || boundDestination !== "community") {
    redirect("/guest/register?reason=unavailable");
  }
  redirect(destinationRoute);
}
