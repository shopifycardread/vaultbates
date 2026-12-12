import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

/**
 * Terms of Service modal.
 */
export default function TermsModal({ onClose }: { onClose: () => void }) {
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
        aria-labelledby="vb-terms-title"
        className="w-full max-w-2xl rounded-sm border border-[#2c333c] bg-[#1b2026] shadow-2xl max-h-[80vh] overflow-y-auto"
      >
        <header className="flex items-center justify-between border-b border-[#2c333c] px-5 py-4">
          <h2
            id="vb-terms-title"
            className="text-base font-bold tracking-tight text-[#f4f5f2]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Terms of Service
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
            By using VaultBates, you agree to these terms. If you do not agree,
            do not use the service.
          </p>
          <p><strong>1. License.</strong> VaultBates is provided under the MIT
            license. You are free to use, copy, modify, merge, publish,
            distribute, sublicense, and/or sell copies of the software, subject
            to the license terms.</p>
          <p><strong>2. No Warranty.</strong> The software is provided "as is",
            without warranty of any kind, express or implied, including but not
            limited to the warranties of merchantability, fitness for a
            particular purpose and noninfringement. In no event shall the
            authors or copyright holders be liable for any claim, damages or
            other liability.</p>
          <p><strong>3. Your Data.</strong> You retain all rights to your PDF
            documents and any content you process with VaultBates. We do not
            claim ownership of your data.</p>
          <p><strong>4. Pro License.</strong> Pro features require a valid
            license key purchased through our payment provider (Polar.sh).
            License keys are personal and non-transferable. Sharing keys
            violates these terms and may result in revocation.</p>
          <p><strong>5. No Liability for Redaction Errors.</strong> VaultBates
            performs permanent redaction by rasterizing pages at 200 DPI. While
            this destroys the original text layer, you are responsible for
            verifying that your redactions are correct before distributing
            produced documents. We are not liable for any disclosure resulting
            from improper use.</p>
          <p><strong>5. Termination.</strong> We may suspend or terminate your
            Pro license if you violate these terms. Upon termination, Pro
            features will be disabled but Free features remain available.</p>
          <p><strong>6. Governing Law.</strong> These terms are governed by the
            laws of the United States, without regard to conflict of law
            principles.</p>
          <p><strong>7. Changes.</strong> We may update these terms. Continued
            use after changes constitutes acceptance.</p>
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