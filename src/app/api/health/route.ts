import { NextResponse } from "next/server";
import { getSupabaseConfig } from "@/lib/supabase/config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SUPABASE_HEALTH_TIMEOUT_MS = 3_000;

function healthResponse(
  status: "ok" | "degraded",
  supabase: "ok" | "unavailable" | "not_checked",
  httpStatus: number,
) {
  return NextResponse.json(
    {
      status,
      service: "tizibane",
      dependencies: { supabase },
      timestamp: new Date().toISOString(),
    },
    {
      status: httpStatus,
      headers: {
        "Cache-Control": "no-store, max-age=0",
        "X-Content-Type-Options": "nosniff",
      },
    },
  );
}

/**
 * Public, non-sensitive health endpoint for uptime monitors.
 * ?mode=live checks only whether the application process can respond.
 * The default readiness check also probes Supabase Auth with a short timeout.
 */
export async function GET(request: Request) {
  const mode = new URL(request.url).searchParams.get("mode");
  if (mode === "live") return healthResponse("ok", "not_checked", 200);

  const { url, key } = getSupabaseConfig();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), SUPABASE_HEALTH_TIMEOUT_MS);

  try {
    const response = await fetch(`${url.replace(/\/$/, "")}/auth/v1/health`, {
      method: "GET",
      headers: { apikey: key, Authorization: `Bearer ${key}` },
      cache: "no-store",
      signal: controller.signal,
    });

    if (!response.ok) return healthResponse("degraded", "unavailable", 503);
    return healthResponse("ok", "ok", 200);
  } catch {
    return healthResponse("degraded", "unavailable", 503);
  } finally {
    clearTimeout(timeout);
  }
}
