import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

// Refresh Supabase sessions and enforce route-bound guest restrictions.
export async function middleware(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  matcher: ["/home", "/home/:path*", "/api", "/api/:path*", "/spotlight", "/spotlight/:path*"],
};
