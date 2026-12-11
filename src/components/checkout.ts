/**
 * Checkout URL resolution. Verified Polar Production URLs are hardcoded
 * here — both the landing pricing cards (PricingSection) and the Upgrade
 * modal cards resolve through TIER_URLS / checkoutUrl().
 */

// Verified Polar Production URLs — single source of truth. Deliberately NOT
// driven by VITE_CHECKOUT_URL_* env vars: a misconfigured env value would
// silently break checkout. Change these constants if the links rotate.
export const CHECKOUT_URLS = {
  annual: 'https://buy.polar.sh/polar_cl_qsmXSaw0fmH8Ns7r9sUWLmSqYO9jpQeYhrOrk0bKce1',
  monthly: 'https://buy.polar.sh/polar_cl_vKKntGzW7fKyuvdB7599Va1w2XsQDorZBtS8M3UvlcS',
  firm: 'https://buy.polar.sh/polar_cl_wtSrUnltuF0vmrjajjyefYulw11CKcFOkYeM91dosmt',
} as const;

/** Per-tier resolved URLs. founder-lifetime and free share the annual link. */
export const TIER_URLS: Record<string, string> = {
  'pro-monthly': CHECKOUT_URLS.monthly,
  'pro-yearly': CHECKOUT_URLS.annual,
  'founder-lifetime': CHECKOUT_URLS.annual,
  'firm-5': CHECKOUT_URLS.firm,
  free: CHECKOUT_URLS.annual,
};

export function checkoutUrl(tierId: string): string {
  return TIER_URLS[tierId] ?? TIER_URLS.free;
}
