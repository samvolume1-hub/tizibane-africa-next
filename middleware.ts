import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

const COOKIE_NAME = "tizibane_guest_scope";
const ALLOWED_SECTIONS = new Set(["spotlight", "people", "business", "groups", "funzone"]);

function decodeBase64Url(value: string) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
  return atob(padded);
}

async function hasValidGuestSession(value: string | undefined, secret: string | undefined, pathname: string) {
  if (!value || !secret) return false;
  const [payloadPart, signaturePart, extra] = value.split(".");
  if (!payloadPart || !signaturePart || extra) return false;
  try {
    const payload = JSON.parse(decodeBase64Url(payloadPart)) as { purpose?: string; exp?: number; sections?: string[] };
    if (payload.purpose !== "tizibane-guest-explore" || !Array.isArray(payload.sections)) return false;
    if (typeof payload.exp !== "number" || payload.exp <= Date.now()) return false;
    const section = pathname.split("/").filter(Boolean)[1];
    if (section && !payload.sections.includes(section)) return false;
    if (section && !ALLOWED_SECTIONS.has(section)) return false;
    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["verify"],
    );
    const signature = Uint8Array.from(decodeBase64Url(signaturePart), (char) => char.charCodeAt(0));
    return await crypto.subtle.verify("HMAC", key, signature, new TextEncoder().encode(payloadPart));
  } catch {
    return false;
  }
}

// Authenticated member pages retain their existing Supabase session refresh.
// Guest pages additionally require a short-lived, signed, read-only scope cookie.
export async function middleware(request: NextRequest) {
  if (request.nextUrl.pathname.startsWith("/explore")) {
    const session = request.cookies.get(COOKIE_NAME)?.value;
    const valid = await hasValidGuestSession(session, process.env.GUEST_SESSION_SECRET, request.nextUrl.pathname);
    if (!valid) {
      const url = new URL("/api/guest-session", request.url);
      url.searchParams.set("returnTo", request.nextUrl.pathname + request.nextUrl.search);
      return NextResponse.redirect(url);
    }
    return NextResponse.next();
  }
  return updateSession(request);
}

export const config = {
  matcher: ["/home/:path*", "/explore/:path*"],
};
