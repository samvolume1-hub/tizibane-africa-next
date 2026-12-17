"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

const DESTINATION_ROUTES: Record<string, string> = {
  spotlight: "/home/connect",
  explore: "/home/people",
  business: "/home/premium",
  groups: "/home/groups",
  funzone: "/home/events",
};

export async function startGuestSession(formData: FormData) {
  const destination = String(formData.get("destination") ?? "");
  const destinationRoute = DESTINATION_ROUTES[destination];
  if (!destinationRoute) redirect("/guest/register?reason=invalid");

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  // Permanent members keep their account and are sent straight to the page.
  if (user && !user.is_anonymous) redirect(destinationRoute);

  // Only a deliberate POST from the Continue as guest form can create a new
  // anonymous identity. This prevents link previews and crawlers from creating
  // anonymous accounts just by requesting the gateway URL.
  if (!user) {
    const captchaToken = String(formData.get("captchaToken") ?? "");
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

  // The database binds the identity to its first destination for two hours.
  // An active session cannot change its own destination.
  const { data: boundDestination, error: bindingError } = await supabase.rpc(
    "create_guest_access_session",
    { p_destination: destination },
  );

  if (bindingError || !boundDestination) redirect("/guest/register?reason=unavailable");
  if (boundDestination !== destination) redirect("/guest/register?reason=session-bound");
  redirect(destinationRoute);
}
