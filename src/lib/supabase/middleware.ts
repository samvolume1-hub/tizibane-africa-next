import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getSupabaseConfig } from "./config";
import { supabaseFetch } from "./fetch";
import { GUEST_ROUTE_DESTINATIONS } from "@/lib/guest-access";

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });
  const { url, key } = getSupabaseConfig();
  const requestPath = request.nextUrl.pathname.replace(/\/+$/, "") || "/";
  const isProtectedPath = requestPath === "/home" || requestPath.startsWith("/home/") || requestPath === "/spotlight" || requestPath.startsWith("/spotlight/") || requestPath === "/api" || requestPath.startsWith("/api/");
  const supabase = createServerClient(url, key, {
    global: { fetch: supabaseFetch },
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(items, headers) {
        items.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        items.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers).forEach(([name, value]) => response.headers.set(name, value));
      },
    },
  });

  const withRefreshedCookies = (next: NextResponse) => {
    response.cookies.getAll().forEach((cookie) => next.cookies.set(cookie));
    return next;
  };

  try {
    const { data: claimData, error: claimsError } = await supabase.auth.getClaims();
    const hasSupabaseAuthCookie = request.cookies.getAll().some(({ name }) =>
      /^sb-.+-auth-token(?:\.\d+)?$/.test(name),
    );
    if ((claimsError || !claimData?.claims) && hasSupabaseAuthCookie && isProtectedPath) {
      return withRefreshedCookies(NextResponse.json(
        { error: "The session could not be verified. Please retry." },
        { status: 503 },
      ));
    }
    const claims = claimData?.claims as Record<string, unknown> | undefined;
    const isAnonymous = String(claims?.is_anonymous ?? "") === "true";

    if (isAnonymous) {
      const pathname = requestPath;

      // Anonymous identities are never allowed to invoke app API routes.
      // Guest pages use the five destination-scoped read RPCs directly.
      if (pathname === "/api" || pathname.startsWith("/api/")) {
        return withRefreshedCookies(NextResponse.json(
          { error: "Guest access is read-only. Sign in to use member services." },
          { status: 403 },
        ));
      }

      if (pathname === "/spotlight" || pathname.startsWith("/spotlight/")) {
        return withRefreshedCookies(NextResponse.redirect(new URL("/guest/register?reason=restricted", request.url)));
      }

      if (pathname === "/home" || pathname.startsWith("/home/")) {
        const destination = GUEST_ROUTE_DESTINATIONS[pathname];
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
    // Keep unauthenticated public API requests working, but fail closed when
    // a request carrying a Supabase session cannot be verified.
    const hasSupabaseAuthCookie = request.cookies.getAll().some(({ name }) =>
      /^sb-.+-auth-token(?:\.\d+)?$/.test(name),
    );
    if (hasSupabaseAuthCookie && isProtectedPath) {
      return withRefreshedCookies(NextResponse.json(
        { error: "The session could not be verified. Please retry." },
        { status: 503 },
      ));
    }
  }

  return response;
}
