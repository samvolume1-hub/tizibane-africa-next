import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getSupabaseConfig } from "./config";
import { supabaseFetch } from "./fetch";

const GUEST_DESTINATIONS: Record<string, string> = {
  "/home/connect": "spotlight",
  "/home/people": "explore",
  "/home/premium": "business",
  "/home/groups": "groups",
  "/home/events": "funzone",
};

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });
  const refreshedCookies: { name: string; value: string; options?: Record<string, unknown> }[] = [];
  const { url, key } = getSupabaseConfig();
  const supabase = createServerClient(url, key, {
    global: { fetch: supabaseFetch },
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(items, headers) {
        items.forEach(({ name, value, options }) => {
          request.cookies.set(name, value);
          refreshedCookies.push({ name, value, options });
        });
        response = NextResponse.next({ request });
        items.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers).forEach(([name, value]) => response.headers.set(name, value));
      },
    },
  });

  try {
    const { data: { claims } } = await supabase.auth.getClaims();
    const isAnonymous = String(claims?.is_anonymous ?? "") === "true";

    if (isAnonymous) {
      const pathname = request.nextUrl.pathname.replace(/\/+$/, "") || "/";

      const withRefreshedCookies = (next: NextResponse) => {
        refreshedCookies.forEach(({ name, value, options }) => {
          next.cookies.set(name, value, options as never);
        });
        return next;
      };

      // Anonymous identities are never allowed to invoke app API routes.
      // Guest pages use the five destination-scoped read RPCs directly.
      if (pathname.startsWith("/api/")) {
        return withRefreshedCookies(NextResponse.json(
          { error: "Guest access is read-only. Sign in to use member services." },
          { status: 403 },
        ));
      }

      if (pathname.startsWith("/home")) {
        const destination = GUEST_DESTINATIONS[pathname];
        if (!destination) {
          return withRefreshedCookies(NextResponse.redirect(new URL("/guest/register?reason=restricted", request.url)));
        }

        // Server Actions are POST requests. Deny every mutation while the
        // browser holds an anonymous guest identity, even on an allowed page.
        if (request.method !== "GET" && request.method !== "HEAD") {
          return withRefreshedCookies(NextResponse.json(
            { error: "Guest access is read-only. Create an account to participate." },
            { status: 403 },
          ));
        }

        const { data: allowed, error } = await supabase.rpc(
          "guest_session_allows",
          { p_destination: destination },
        );
        if (error || allowed !== true) {
          return withRefreshedCookies(NextResponse.redirect(new URL("/guest/register?reason=expired", request.url)));
        }
      }
    }
  } catch {
    // A transient auth-network failure must not turn every /home navigation
    // into an opaque middleware 500. Page-level auth checks remain in place.
  }

  return response;
}
