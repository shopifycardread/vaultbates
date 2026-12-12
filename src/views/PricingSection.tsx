import { TIERS } from '../components/pricing';
import { checkoutUrl } from '../components/checkout';

/**
 * Landing pricing table — 3 columns (Free / Pro / Firm) reusing the same
 * tier data as the UpgradeModal cards, so prices can never drift.
 * Paper background, ink text, brass CTAs.
 * Default selection: Pro Annual ($99/yr, Save 56%).
 */
export default function PricingSection() {
  const free = TIERS[0];
  const proAnnual = TIERS[2];
  const firm = TIERS[3];

  const cta =
    'flex h-9 w-full items-center justify-center rounded-[4px] bg-[#c8a24a] text-[13px] font-bold tracking-wide text-[#101418] transition-colors hover:bg-[#d8b45c] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c8a24a] focus-visible:ring-offset-2 focus-visible:ring-offset-[#f4f5f2]';

  const defaultBadge = 'inline-flex items-center rounded-full bg-[#c8a24a] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#101418]';

  return (
    <section
      id="pricing"
      aria-labelledby="pricing-heading"
      className="py-20 px-6 md:px-12 lg:px-20"
      style={{ maxWidth: '960px', margin: '0 auto' }}
    >
      <h2
        id="pricing-heading"
        className="text-3xl md:text-4xl font-bold text-center mb-4"
        style={{ fontFamily: '"Libre Baskerville", Georgia, "Times New Roman", serif' }}
      >
        Pricing
      </h2>
      <p className="text-center text-base text-[var(--ink-muted,#3d444d)] mb-12 max-w-xl mx-auto">
        The free plan is genuinely free. Pro unlocks everything; pick a
        payment schedule you can live with.
      </p>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Free */}
        <article
          className="rounded-[4px] border border-[#8e2f2f]/40 bg-[#f4f5f2] p-6 flex flex-col"
          aria-label={`${free.name} plan`}
        >
          <h3 className="text-lg font-bold text-[var(--ink,#101418)]">{free.name}</h3>
          <p className="mt-1 text-3xl font-bold tabular-nums text-[#8e2f2f]">
            {free.price}
          </p>
          <p className="mt-1 text-xs text-[var(--ink-muted,#3d444d)]">{free.blurb}</p>
          <ul className="mt-4 flex-1 space-y-2 text-[13px] leading-snug text-[var(--ink-muted,#3d444d)]">
            {free.includes.map((line) => (
              <li key={line} className="flex gap-2">
                <span className="mt-[6px] size-1 shrink-0 rounded-full bg-[#8e2f2f]" aria-hidden="true" />
                {line}
              </li>
            ))}
          </ul>
          <a
            href="#workspace"
            className={`${cta} mt-6`}
            aria-label="Start with the Free plan"
          >
            Start free
          </a>
        </article>

        {/* Pro Annual — DEFAULT */}
        <article
          className="rounded-[4px] border-2 border-[#c8a24a] bg-[#f4f5f2] p-6 flex flex-col ring-2 ring-[#c8a24a]/30"
          aria-label={`${proAnnual.name} plan (recommended)`}
        >
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="text-lg font-bold text-[var(--ink,#101418)]">{proAnnual.name}</h3>
            <span className={defaultBadge}>
              Recommended
            </span>
          </div>
          <p className="mt-1 text-3xl font-bold tabular-nums text-[#c8a24a]">
            {proAnnual.price}
            <span className="ml-1 text-xs font-medium text-[var(--ink-muted,#3d444d)]">
              {proAnnual.period}
            </span>
          </p>
          <p className="mt-1 text-xs text-[var(--ink-muted,#3d444d)]">{proAnnual.blurb}</p>
          <ul className="mt-4 flex-1 space-y-2 text-[13px] leading-snug text-[var(--ink-muted,#3d444d)]">
            <li className="flex gap-2">
              <span className="mt-[6px] size-1 shrink-0 rounded-full bg-[#c8a24a]" aria-hidden="true" />
              Unlimited files and pages
            </li>
            <li className="flex gap-2">
              <span className="mt-[6px] size-1 shrink-0 rounded-full bg-[#c8a24a]" aria-hidden="true" />
              Multi-PDF batch queues with continuous Bates numbering
            </li>
            <li className="flex gap-2">
              <span className="mt-[6px] size-1 shrink-0 rounded-full bg-[#c8a24a]" aria-hidden="true" />
              Search &amp; Redact SSNs, emails, phone numbers, custom keywords
            </li>
            <li className="flex gap-2">
              <span className="mt-[6px] size-1 shrink-0 rounded-full bg-[#c8a24a]" aria-hidden="true" />
              CSV/JSON Redaction &amp; Bates audit logs
            </li>
          </ul>
          <div className="mt-4 flex flex-col gap-2 text-center text-[11px] text-[var(--ink-muted,#3d444d)]">
            <span className={defaultBadge}>
              Save {proAnnual.savings} vs monthly
            </span>
          </div>
          <a
            href={checkoutUrl(proAnnual.id)}
            target="_blank"
            rel="noreferrer"
            className={`${cta} mt-4`}
            aria-label={`Choose ${proAnnual.name}`}
          >
            Choose {proAnnual.name}
          </a>
        </article>

        {/* Firm */}
        <article
          className="rounded-[4px] border border-[#c8a24a]/50 bg-[#f4f5f2] p-6 flex flex-col"
          aria-label={`${firm.name} plan`}
        >
          <h3 className="text-lg font-bold text-[var(--ink,#101418)]">{firm.name}</h3>
          <p className="mt-1 text-3xl font-bold tabular-nums text-[#c8a24a]">
            {firm.price}
            <span className="ml-1 text-xs font-medium text-[var(--ink-muted,#3d444d)]">
              {firm.period}
            </span>
          </p>
          <p className="mt-1 text-xs text-[var(--ink-muted,#3d444d)]">{firm.blurb}</p>
          <ul className="mt-4 flex-1 space-y-2 text-[13px] leading-snug text-[var(--ink-muted,#3d444d)]">
            {firm.includes.map((line) => (
              <li key={line} className="flex gap-2">
                <span className="mt-[6px] size-1 shrink-0 rounded-full bg-[#c8a24a]" aria-hidden="true" />
                {line}
              </li>
            ))}
          </ul>
          <a
            href={checkoutUrl(firm.id)}
            target="_blank"
            rel="noreferrer"
            className={`${cta} mt-6`}
            aria-label={`Choose ${firm.name} for 5 seats`}
          >
            Choose {firm.name}
          </a>
        </article>
      </div>

      <p className="mt-8 text-center text-[12px] text-[var(--ink-muted,#3d444d)]">
        License validation only checks the key string. Zero PDF data, filenames,
        or document metadata are ever sent anywhere.
      </p>
    </section>
  );
}
