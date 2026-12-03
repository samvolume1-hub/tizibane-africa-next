export function isValidContentLengthHeader(value: string, maxBytes: number): boolean {
  if (!/^\d+$/.test(value)) return false;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed >= 0 && parsed <= maxBytes;
}

export function getFutureSpotlightExpiryIso(value: string, now = Date.now()): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const startOfDay = new Date(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(startOfDay.getTime()) || startOfDay.toISOString().slice(0, 10) !== value) return null;
  const expiry = new Date(`${value}T23:59:59.999Z`);
  return expiry.getTime() > now ? expiry.toISOString() : null;
}
