import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

/**
 * Privacy Policy modal.
 */
export default function PrivacyModal({ onClose }: { onClose: () => void }) {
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
        aria-labelledby="vb-privacy-title"
        className="w-full max-w-2xl rounded-sm border border-[#2c333c] bg-[#1b2026] shadow-2xl max-h-[80vh] overflow-y-auto"
      >
        <header className="flex items-center justify-between border-b border-[#2c333c] px-5 py-4">
          <h2
            id="vb-privacy-title"
            className="text-base font-bold tracking-tight text-[#f4f5f2]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Privacy Policy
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

        <div className="px-5 py-4 space-y-4 text-[#c3c9d1] text-[13px] leading-relaxed">
          <p>
            <strong>No data collection.</strong> VaultBates does not collect,
            store, or transmit any personal data, PDF content, filenames, or
            usage analytics. All processing happens entirely in your browser.
          </p>
          <p>
            <strong>Local-only processing.</strong> When you open a PDF, the
            file is read from your local filesystem into memory. Redaction,
            Bates stamping, and export all occur via in-browser libraries
            (pdf-lib, pdfjs-dist, JSZip). No file data is ever sent to a
            server.
          </p>
          <p>
            <strong>License activation.</strong> When you activate a Pro
            license, the license key string is sent to the payment provider's
            validation endpoint (Polar.sh or Lemon Squeezy). The key is stored
            in your browser's localStorage for offline re-validation. No PDF
            content, filenames, or document metadata are ever transmitted.
          </p>
          <p>
            <strong>No cookies, no tracking.</strong> VaultBates uses no
            cookies, no localStorage beyond the license key, and no
            third-party scripts. You can run it in an incognito/private tab
            for maximum assurance.
          </p>
          <p>
            <strong>Offline capability.</strong> After the initial load,
            VaultBates works fully offline — even the license re-validation
            has a 30-day grace period. An air-gapped browser session is
            fully supported.
          </p>
          <p>
            <strong>Source code.</strong> The source code is available under
            the MIT license. You are free to audit, modify, and self-host.
          </p>
        </div>

        <footer className="border-t border-[#2c333c] px-5 py-3">
          <p className="text-[11px] leading-relaxed text-[#9aa4b0]">
            Last updated: December 2026. Questions? Contact{' '}
            <a href="mailto:support@vaultbates.app" className="underline underline-offset-2 hover:text-[#c8a24a]">
              support@vaultbates.app
            </a>
          </p>
        </footer>
      </div>
    </div>,
    document.body,
  );
}