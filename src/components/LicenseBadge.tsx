import { useLicense } from '../hooks/useLicense';

/**
 * Top-bar plan pill: "Free" (muted) or "Pro Active" (brass + dot).
 * Clicking fires `vb:request-license`, which the top bar turns into the
 * activation modal.
 */
export default function LicenseBadge({
  className = '',
}: {
  className?: string;
}) {
  const { license } = useLicense();
  const pro = license.tier === 'pro' && license.status === 'valid';

  return (
    <button
      type="button"
      onClick={() =>
        window.dispatchEvent(new CustomEvent('vb:request-license'))
      }
      className={`flex h-7 items-center gap-1.5 rounded-full border px-3 text-[10.5px] font-semibold tracking-wide transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c8a24a] ${className} ${
        pro
          ? 'border-[#c8a24a]/40 bg-[#c8a24a]/10 text-[#c8a24a]'
          : 'border-[#3a424c] bg-transparent text-[#9aa4b0] hover:border-[#c8a24a]/40 hover:text-[#dfe3e8]'
      }`}
      title={pro ? 'Pro license active — manage or deactivate' : 'Activate a Pro license key'}
    >
      {pro && (
        <span className="size-1.5 rounded-full bg-[#c8a24a]" aria-hidden="true" />
      )}
      {pro ? 'Pro Active' : 'Free'}
    </button>
  );
}
