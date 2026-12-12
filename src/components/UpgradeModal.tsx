import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { checkoutUrl } from './checkout';
import { TIERS, type Tier } from './pricing';

export type UpgradeReason =
  | 'multi-file'
  | 'page-limit'
  | 'search-redact'
  | 'audit-log';

export interface UpgradeDetail {
  reason: UpgradeReason;
  /** Optional page count to personalize the 'page-limit' message. */
  pageCount?: number;
}

interface UpgradeModalProps {
  detail?: UpgradeDetail;
  onClose: () => void;
}

const REASON_MESSAGES: Record<UpgradeReason, (n?: number) => string> = {
  'multi-file':
    () =>
      'The free plan holds one document at a time. Pro processes whole production sets — every file stamped in sequence.',
  'page-limit':
    (n) =>
      n
        ? `This document has ${n} pages. The free plan allows up to 5.`
        : 'The free plan stops at 5 pages per document. Pro removes the limit entirely.',
  'search-redact':
    () =>
      'Search & Redact is a Pro feature. Pro scans every page for SSNs, emails, phone numbers, or your own keywords and turns each match into a redaction box.',
  'audit-log':
    () =>
      'The Redaction & Bates audit log is a Pro feature. Pro exports a per-file CSV and JSON record — filenames, Bates ranges, redaction counts.',
};

function TierCard({
  tier,
  onClose,
}: {
  tier: Tier;
  onClose: () => void;
}) {
  const isFree = tier.accent === 'oxblood';
  const isCurrent = isFree;
  const isRecommended = tier.id === 'pro-yearly';
  const ring =
    tier.accent === 'brass'
      ? isRecommended
        ? 'border-2 border-[#c8a24a] ring-2 ring-[#c8a24a]/30'
        : 'border-[#c8a24a]/50'
      : 'border-[#8e2f2f]/50';
  const priceColor =
    tier.accent === 'brass' ? 'text-[#c8a24a]' : 'text-[#b98a8a]';
  return (
    <li
      className={`flex flex-col rounded-sm border ${ring} bg-[#14181d] p-4`}
      aria-label={`${tier.name} plan${isRecommended ? ' (recommended)' : ''}`}
    >
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-sm font-bold tracking-wide text-[#dfe3e8]">
          {tier.name}
        </h3>
        {isCurrent && (
          <span className="text-[10px] font-semibold uppercase tracking-wider text-[#9aa4b0]">
            Current
          </span>
        )}
        {isRecommended && (
          <span className="inline-flex items-center rounded-full bg-[#c8a24a] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#101418]">
            Recommended
          </span>
        )}
      </div>
      <p className={`mt-1 text-2xl font-bold tabular-nums ${priceColor}`}>
        {tier.price}
        {tier.period && (
          <span className="ml-1 text-xs font-medium text-[#9aa4b0]">
            {tier.period}
          </span>
        )}
      </p>
      <p className="mt-1 text-[11px] text-[#9aa4b0]">{tier.blurb}</p>
      <ul className="mt-3 flex-1 space-y-1.5 text-[11.5px] leading-snug text-[#c3c9d1]">
        {tier.includes.map((line) => (
          <li key={line} className="flex gap-2">
            <span
              className={`mt-[6px] size-1 shrink-0 rounded-full ${
                tier.accent === 'brass' ? 'bg-[#c8a24a]' : 'bg-[#8e2f2f]'
              }`}
              aria-hidden="true"
            />
            {line}
          </li>
        ))}
      </ul>
      {isFree ? (
        <button
          type="button"
          className="mt-4 h-8 rounded-sm border border-[#3a424c] text-[11px] font-semibold tracking-wide text-[#9aa4b0]"
          onClick={onClose}
        >
          Staying on Free
        </button>
      ) : isRecommended ? (
        <a
          href={checkoutUrl(tier.id)}
          target="_blank"
          rel="noreferrer"
          className="mt-4 flex h-9 items-center justify-center rounded-sm bg-[#c8a24a] text-[12px] font-bold tracking-wide text-[#101418] transition-colors hover:bg-[#d8b45c] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c8a24a] focus-visible:ring-offset-2 focus-visible:ring-offset-[#1b2026]"
        >
          Select {tier.name}
        </a>
      ) : (
        <a
          href={checkoutUrl(tier.id)}
          target="_blank"
          rel="noreferrer"
          className="mt-4 flex h-8 items-center justify-center rounded-sm bg-[#c8a24a] text-[11px] font-bold tracking-wide text-[#101418] transition-colors hover:bg-[#d8b45c] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c8a24a] focus-visible:ring-offset-2 focus-visible:ring-offset-[#1b2026]"
        >
          Select {tier.name}
        </a>
      )}
    </li>
  );
}

/**
 * "Upgrade to Pro" modal — rendered into document.body, dark overlay only
 * (no backdrop blur), focus-trapped, Escape closes.
 * Opened by WorkspaceTopBar on the `vb:request-upgrade` window event
 * ({ detail: { reason, pageCount? } }).
 */
export default function UpgradeModal({ detail, onClose }: UpgradeModalProps) {
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const panel = panelRef.current;
    const focusable = () => {
      const els = panel?.querySelectorAll<HTMLElement>(
        'button, [href], input, select, textarea',
      );
      return els ? Array.from(els) : [];
    };
    focusable()[0]?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      } else if (e.key === 'Tab') {
        const els = Array.from(focusable());
        if (els.length === 0) return;
        const first = els[0];
        const last = els[els.length - 1];
        const active = document.activeElement as HTMLElement | null;
        if (e.shiftKey && (active === first || !panel?.contains(active))) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && active === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  const rawReason = detail?.reason;
  const reason: UpgradeReason =
    rawReason !== undefined && rawReason in REASON_MESSAGES ? rawReason : 'page-limit';
  const message = REASON_MESSAGES[reason](detail?.pageCount);

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="vb-upgrade-title"
        className="w-full max-w-3xl rounded-sm border border-[#2c333c] bg-[#1b2026] shadow-2xl"
      >
        <header className="flex items-center justify-between border-b border-[#2c333c] px-5 py-4">
          <h2
            id="vb-upgrade-title"
            className="text-base font-bold tracking-tight text-[#f4f5f2]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Upgrade to Pro
          </h2>
          <button
            type="button"
            aria-label="Close"
            className="flex size-7 items-center justify-center rounded-sm text-[#9aa4b0] transition-colors hover:bg-[#2c333c] hover:text-[#dfe3e8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c8a24a]"
            onClick={onClose}
          >
            <svg
              className="size-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </header>

        <div className="px-5 py-4">
          <p className="text-[13px] leading-relaxed text-[#c3c9d1]" aria-live="polite">
            {message}
          </p>
          <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3" role="list">
            {TIERS.map((tier) => (
              <TierCard key={tier.id} tier={tier} onClose={onClose} />
            ))}
          </ul>
        </div>

        <footer className="border-t border-[#2c333c] px-5 py-3">
          <p className="text-[11px] leading-relaxed text-[#9aa4b0]">
            Validation sends the license key string only — never your PDFs,
            filenames, or document metadata.
          </p>
          <button
            type="button"
            className="mt-2 block text-center text-[11px] font-medium text-[#9aa4b0] underline underline-offset-2 transition-colors hover:text-[#dfe3e8]"
            onClick={() => {
              onClose();
              window.dispatchEvent(new CustomEvent('vb:request-license'));
            }}
          >
            Already have a license key? Activate
          </button>
        </footer>
      </div>
    </div>,
    document.body,
  );
}
