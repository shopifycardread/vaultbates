export const TIER_URLS: Record<string, string | undefined> = {
  'pro-monthly': import.meta.env.VITE_CHECKOUT_URL_MONTHLY,
  'pro-yearly': import.meta.env.VITE_CHECKOUT_URL_ANNUAL,
  'founder-lifetime': import.meta.env.VITE_CHECKOUT_URL_ANNUAL, // or a separate var if you add one
  'firm-5': import.meta.env.VITE_CHECKOUT_URL_FIRM,
  free: import.meta.env.VITE_CHECKOUT_URL_ANNUAL, // base URL
};

export function checkoutUrl(tierId: string): string {
  return TIER_URLS[tierId] ?? TIER_URLS.free ?? '/checkout';
}