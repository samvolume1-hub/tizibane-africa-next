/**
 * Verify browser-originated writes against the application's configured public
 * origin. Render and other reverse proxies can expose an internal request URL,
 * so request.url is not a reliable production origin authority.
 */
export function isTrustedRequestOrigin(
  request: Request,
  configuredSiteUrl: string | undefined,
  isProduction = process.env.NODE_ENV === "production",
): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;

  try {
    const suppliedOrigin = new URL(origin);
    if (suppliedOrigin.origin !== origin) return false;

    const configured = configuredSiteUrl?.trim();
    if (configured) {
      const expectedOrigin = new URL(configured);
      if (isProduction && expectedOrigin.protocol !== "https:") return false;
      return suppliedOrigin.origin === expectedOrigin.origin;
    }

    // Local development may use its request origin. Production must fail closed
    // when its canonical public origin has not been configured.
    if (isProduction) return false;
    return suppliedOrigin.origin === new URL(request.url).origin;
  } catch {
    return false;
  }
}
