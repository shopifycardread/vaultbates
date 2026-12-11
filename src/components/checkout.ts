/**
 * Checkout URL resolution. VITE_CHECKOUT_URL_* env vars feed both the
 * landing pricing cards (PricingSection) and the Upgrade modal cards.
 *
 * Some editors / paste flows wrap the URL in Markdown link syntax, e.g.
 * `[Buy Pro](https://buy.polar.sh/polar_cl_x)` — so we sanitize before
 * rendering the anchor. Each tier has a clean fallback so a missing or
 * unparseable env value can never produce a broken link.
 */

/** Extract a clean `https://...` URL from a possibly-Markdown-wrapped string. */
function extractUrl(raw: string): string | undefined {
  // Prefer the exact buy.polar.sh link; fall back to any bare https URL.
  const polar = raw.match(/https:\/\/buy\.polar\.sh\/[^\s\)\]]+/);
  if (polar) return polar[0];
  const any = raw.match(/https:\/\/[^\s\)\]]+/);
  return any ? any[0] : undefined;
}

/**
 * Returns a guaranteed-clean checkout URL. If `raw` contains a parsable
 * https URL (plain or Markdown `[text](url)`) it is returned; otherwise the
 * `fallback` is used.
 */
export function sanitizeCheckoutUrl(
  raw: string | undefined,
  fallback: string,
): string {
  if (raw && raw.trim()) {
    const url = extractUrl(raw);
    if (url) return url;
  }
  return fallback;
}

// Exact clean fallbacks (used when the env var is missing or unparseable).
const FALLBACK = {
  annual: 'https://buy.polar.sh/polar_cl_qsmXSaw0fmH8Ns7r9sUWLmSqYO9jpQeYhrOrk0bKce1',
  monthly: 'https://buy.polar.sh/polar_cl_vKKntGzW7fKyuvdB7599Va1w2XsQDorZBtS8M3UvlcS',
  firm: 'https://buy.polar.sh/polar_cl_wtSrUnltuF0vmrjajjyefYulw11CKcFOkYeM91dosmt',
} as const;

/** Per-tier resolved URLs. founder-lifetime and free share the annual link. */
export const TIER_URLS: Record<string, string> = {
  'pro-monthly': sanitizeCheckoutUrl(
    import.meta.env.VITE_CHECKOUT_URL_MONTHLY,
    FALLBACK.monthly,
  ),
  'pro-yearly': sanitizeCheckoutUrl(
    import.meta.env.VITE_CHECKOUT_URL_ANNUAL,
    FALLBACK.annual,
  ),
  'founder-lifetime': sanitizeCheckoutUrl(
    import.meta.env.VITE_CHECKOUT_URL_ANNUAL,
    FALLBACK.annual,
  ),
  'firm-5': sanitizeCheckoutUrl(
    import.meta.env.VITE_CHECKOUT_URL_FIRM,
    FALLBACK.firm,
  ),
  free: sanitizeCheckoutUrl(
    import.meta.env.VITE_CHECKOUT_URL_ANNUAL,
    FALLBACK.annual,
  ),
};

export function checkoutUrl(tierId: string): string {
  return TIER_URLS[tierId] ?? TIER_URLS.free;
}
