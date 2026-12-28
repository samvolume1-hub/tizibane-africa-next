import { createHmac } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";

const ALLOWED_SECTIONS = ["spotlight", "people", "business", "groups", "funzone"];
const SESSION_SECONDS = 30 * 60;

function safeReturnTo(value: string | null) {
  if (!value || !value.startsWith("/explore") || value.startsWith("//")) return "/explore";
  const section = value.split("?")[0].split("/").filter(Boolean)[1];
  if (section && !ALLOWED_SECTIONS.includes(section)) return "/explore";
  return value;
}

export async function GET(request: NextRequest) {
  const secret = process.env.GUEST_SESSION_SECRET;
  if (!secret) return NextResponse.json({ error: "Guest preview is not configured." }, { status: 503 });

  const payload = Buffer.from(JSON.stringify({
    purpose: "tizibane-guest-explore",
    sections: ALLOWED_SECTIONS,
    exp: Date.now() + SESSION_SECONDS * 1000,
  })).toString("base64url");
  const signature = createHmac("sha256", secret).update(payload).digest("base64url");
  const token = payload + "." + signature;
  const response = NextResponse.redirect(new URL(safeReturnTo(request.nextUrl.searchParams.get("returnTo")), request.url));
  response.cookies.set("tizibane_guest_scope", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/explore",
    maxAge: SESSION_SECONDS,
  });
  return response;
}
