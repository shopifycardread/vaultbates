export const TIER_URLS: Record<string, string | undefined> = {
  'pro-monthly': cleanUrl(import.meta.env.VITE_CHECKOUT_URL_MONTHLY),
  'pro-yearly': cleanUrl(import.meta.env.VITE_CHECKOUT_URL_ANNUAL),
  'founder-lifetime': cleanUrl(import.meta.env.VITE_CHECKOUT_URL_ANNUAL), // or a separate var if you add one
  'firm-5': cleanUrl(import.meta.env.VITE_CHECKOUT_URL_FIRM),
  free: cleanUrl(import.meta.env.VITE_CHECKOUT_URL_ANNUAL), // base URL
};

export function checkoutUrl(tierId: string): string {
  return TIER_URLS[tierId] ?? TIER_URLS.free ?? '/checkout';
}

/**
 * Strips accidental Markdown link syntax from env-provided checkout URLs,
 * e.g. "[https://buy.polar.sh/x](https://buy.polar.sh/x)" -> "https://buy.polar.sh/x".
 * So a pasted .env value can never produce a broken anchor.
 */
export function cleanUrl(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  const m = raw.match(/\[[^\]]*\]\(([^)]+)\)/);
  return (m ? m[1] : raw).trim();
}