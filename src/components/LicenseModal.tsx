import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLicense } from '../hooks/useLicense';

/**
 * "Activate License Key" modal. Opened by the `vb:request-license` window
 * event (LicenseBadge or top-bar button) and closes itself on success.
 * Input is monospace with a brass focus ring; Deactivate shows only when
 * Pro is active. Toast is a portal'd pill, brass for success.
 */
export default function LicenseModal({
  onClose,
}: {
  onClose: () => void;
}) {
  const { license, activate, deactivate } = useLicense();
  const [key, setKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isPro = license.tier === 'pro' && license.status === 'valid';

  useEffect(() => {
    inputRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await activate(key);
      setKey('');
      setToast('Pro activated — unlimited files, pages, Search & Redact, Audit Log');
      // Let the toast be read, then close the modal.
      closeTimerRef.current = setTimeout(onClose, 4500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Activation failed');
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    return () => {
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    };
  }, []);

  return (
    <>
      {createPortal(
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="vb-license-title"
            className="w-full max-w-sm rounded-sm border border-[#2c333c] bg-[#1b2026] shadow-2xl"
          >
            <header className="flex items-center justify-between border-b border-[#2c333c] px-5 py-4">
              <h2
                id="vb-license-title"
                className="text-base font-bold tracking-tight text-[#f4f5f2]"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Activate License Key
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

            <form onSubmit={submit} className="px-5 py-4">
              <label htmlFor="vb-license-key" className="sr-only">
                License key
              </label>
              <input
                id="vb-license-key"
                ref={inputRef}
                value={key}
                onChange={(e) => setKey(e.target.value)}
                disabled={busy}
                autoComplete="off"
                spellCheck={false}
                placeholder="VLT-XXXX-XXXX-XXXX"
                className="w-full rounded-sm border border-[#3a424c] bg-[#14181d] px-3 py-2 font-mono text-[13px] tracking-wide text-[#dfe3e8] placeholder:text-[#5d6672] focus:border-[#c8a24a] focus:outline-none disabled:opacity-50"
              />
              {error && (
                <p
                  role="alert"
                  className="mt-2 text-[11.5px] font-medium text-[#c96a6a]"
                >
                  {error}
                </p>
              )}
              <button
                type="submit"
                disabled={busy || !key.trim()}
                className="mt-4 flex h-9 w-full items-center justify-center rounded-sm bg-[#c8a24a] text-[12px] font-bold tracking-wide text-[#101418] transition-colors hover:bg-[#d8b45c] disabled:pointer-events-none disabled:opacity-40"
              >
                {busy ? 'Validating…' : 'Activate'}
              </button>
              <p className="mt-3 text-center text-[11px] leading-relaxed text-[#9aa4b0]">
                Validation sends the license key string only — never your PDFs,
                filenames, or document metadata.
              </p>
              <button
                type="button"
                className="mx-auto mt-2 block text-[11px] font-medium text-[#9aa4b0] underline underline-offset-2 transition-colors hover:text-[#dfe3e8]"
                onClick={() => window.dispatchEvent(new CustomEvent('vb:request-upgrade'))}
              >
                Need a license? View plans
              </button>
              {isPro && (
                <button
                  type="button"
                  onClick={() => {
                    deactivate();
                    setKey('');
                    setError(null);
                  }}
                  className="mx-auto mt-2 block text-[11px] font-medium text-[#9aa4b0] underline underline-offset-2 transition-colors hover:text-[#dfe3e8]"
                >
                  Deactivate
                </button>
              )}
            </form>
          </div>
        </div>,
        document.body,
      )}
      {toast &&
        createPortal(
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-5 left-1/2 z-[60] -translate-x-1/2 rounded-sm border border-[#c8a24a]/60 bg-[#1b2026] px-4 py-2.5 text-[12px] font-semibold tracking-wide text-[#c8a24a] shadow-lg"
          >
            {toast}
          </div>,
          document.body,
        )}
    </>
  );
}
