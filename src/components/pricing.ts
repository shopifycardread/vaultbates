/** Shared tier data + checkout URL, used by UpgradeModal and PricingSection
 * so the landing table and the modal cards can never drift apart. */

export interface Tier {
  /** Checkout query param; "free" opens the base URL. */
  id: string;
  name: string;
  price: string;
  period?: string;
  blurb: string;
  includes: string[];
  accent: 'oxblood' | 'brass' | 'muted';
  /** Savings percentage for yearly plans (e.g., "56%") */
  savings?: string;
  /** Original price for strikethrough display */
  originalPrice?: string;
}

export const TIERS: Tier[] = [
  {
    id: 'free',
    name: 'Free',
    price: '$0',
    blurb: 'The current plan.',
    includes: [
      'One document at a time',
      'Up to 5 pages per document',
      'Drag-to-draw redaction + Bates stamping',
      '100% local processing — files never leave the browser',
    ],
    accent: 'oxblood',
  },
  {
    id: 'pro-monthly',
    name: 'Pro Monthly',
    price: '$19',
    period: 'per month',
    blurb: 'Everything, cancel anytime.',
    includes: [
      'Unlimited files and pages',
      'Search & Redact (SSN / email / phone / keywords)',
      'Redaction & Bates audit logs (CSV + JSON)',
      'Firm-wide batch Bates sequencing',
    ],
    accent: 'brass',
  },
  {
    id: 'pro-yearly',
    name: 'Pro Yearly',
    price: '$99',
    period: 'per year',
    blurb: 'All of Pro, save 56% vs monthly.',
    includes: [
      'Everything in Pro Monthly',
      'Priority license support',
    ],
    accent: 'brass',
    savings: '56%',
    originalPrice: '$228',
  },
  {
    id: 'founder-lifetime',
    name: 'Founder Lifetime',
    price: '$299',
    period: 'once',
    blurb: 'Pay once, run forever.',
    includes: [
      'Everything in Pro Monthly',
      'Perpetual license, one seat',
      'All future Pro updates',
    ],
    accent: 'brass',
  },
  {
    id: 'firm-5',
    name: 'Firm',
    price: '$79',
    period: 'per month · 5 seats',
    blurb: '5 seats, shared license, one checkout.',
    includes: [
      '5 Pro seats under one license',
      'Shared batch Bates sequences',
      'Audit logs for every seat',
      'Invoice billing',
    ],
    accent: 'brass',
  },
];

/** Set VITE_CHECKOUT_URL to the Lemon Squeezy / Polar checkout.
 *  shortcut: no base URL yet — the link degrades to /checkout until it is. */
export function checkoutUrl(tierId: string): string {
  const base = import.meta.env.VITE_CHECKOUT_URL ?? '/checkout';
  return tierId === 'free' ? base : `${base}?tier=${tierId}`;
}
