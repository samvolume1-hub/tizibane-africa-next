import { createServerClient } from "@supabase/ssr";
import { NextRequest, NextResponse } from "next/server";
import { getSupabaseConfig } from "@/lib/supabase/config";
import { supabaseFetch } from "@/lib/supabase/fetch";

export const dynamic = "force-dynamic";

const DESTINATION_ROUTES: Record<string, string> = {
  spotlight: "/home/connect",
  explore: "/home/people",
  business: "/home/premium",
  groups: "/home/groups",
  funzone: "/home/events",
};

function guestRedirect(request: NextRequest, reason: string) {
  return NextResponse.redirect(new URL(`/guest/register?reason=${encodeURIComponent(reason)}`, request.url));
}

export async function GET(request: NextRequest) {
  const destination = request.nextUrl.searchParams.get("destination") ?? "";
  const destinationRoute = DESTINATION_ROUTES[destination];
  if (!destinationRoute) return guestRedirect(request, "invalid");

  let response = NextResponse.redirect(new URL(destinationRoute, request.url));
  response.headers.set("Cache-Control", "private, no-store, max-age=0");

  try {
    const { url, key } = getSupabaseConfig();
    const supabase = createServerClient(url, key, {
      global: { fetch: supabaseFetch },
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(items) {
          items.forEach(({ name, value, options }) => {
            request.cookies.set(name, value);
            response.cookies.set(name, value, options);
          });
        },
      },
    });

    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError) return guestRedirect(request, "unavailable");

    // Existing permanent members go straight to the real destination.
    if (user && !user.is_anonymous) return response;

    // Create a Supabase anonymous identity only when no session exists.
    if (!user) {
      const { data, error } = await supabase.auth.signInAnonymously();
      if (error || !data.user?.is_anonymous) return guestRedirect(request, "unavailable");
    }

    // The database creates the two-hour binding once. An active binding cannot
    // be changed by passing another destination in the URL.
    const { data: boundDestination, error: bindingError } = await supabase.rpc(
      "create_guest_access_session",
      { p_destination: destination },
    );

    if (bindingError || !boundDestination) return guestRedirect(request, "unavailable");
    if (boundDestination !== destination) {
      return guestRedirect(request, `session-bound&destination=${encodeURIComponent(boundDestination)}`);
    }

    return response;
  } catch {
    return guestRedirect(request, "unavailable");
  }
}
