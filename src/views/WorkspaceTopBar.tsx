import { useEffect, useState } from 'react';
import { useVault } from '../store';
import { can } from '../lib/license';
import { downloadLog } from '../lib/zipExporter';
import LicenseBadge from '../components/LicenseBadge';
import UpgradeModal, { type UpgradeDetail } from '../components/UpgradeModal';
import LicenseModal from '../components/LicenseModal';
import PrivacyModal from '../components/PrivacyModal';
import TermsModal from '../components/TermsModal';

interface WorkspaceTopBarProps {
  /** Open-file-browse handler (the drop overlay's button); optional. */
  onOpenClick?: () => void;
  /** Export slot — decoupled. Defaults to dispatching the window event
   *  `vb:request-export`; a Workspace that owns the export flow can pass a
   *  callback instead and wire its own handler to that event. */
  onRequestExport?: () => void;
  className?: string;
}

/**
 * Workspace top bar: wordmark, local-processing trust pill, redact/pan
 * tools, zoom controls, undo/redo, and the Export slot.
 *
 * Decoupled from the Viewer: tool/zoom commands go out as window events
 * (`vb:tool-change`, `vb:zoom-in`, `vb:zoom-out`, `vb:zoom-fit`) and the
 * current zoom comes back as `vb:zoom-change`. Undo/redo are the only
 * direct store writes.
 */
export default function WorkspaceTopBar({
  onOpenClick,
  onRequestExport,
  className = '',
}: WorkspaceTopBarProps) {
  const { state, dispatch } = useVault();
  const [tool, setTool] = useState<'redact' | 'pan'>('redact');
  const [zoomPct, setZoomPct] = useState(100);
  const [upgrade, setUpgrade] = useState<UpgradeDetail | null>(null);
  const [licenseOpen, setLicenseOpen] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [termsOpen, setTermsOpen] = useState(false);

  useEffect(() => {
    const onZoom = (e: Event) => {
      const z = (e as CustomEvent<{ zoom: number }>).detail?.zoom;
      if (typeof z === 'number') setZoomPct(Math.round(z * 100));
    };
    window.addEventListener('vb:zoom-change', onZoom);
    const onUpgrade = (e: Event) =>
      setUpgrade((e as CustomEvent<UpgradeDetail>).detail ?? { reason: 'page-limit' });
    const onLicense = () => setLicenseOpen(true);
    const onPrivacy = () => setPrivacyOpen(true);
    const onTerms = () => setTermsOpen(true);
    window.addEventListener('vb:request-upgrade', onUpgrade);
    window.addEventListener('vb:request-license', onLicense);
    window.addEventListener('vb:request-privacy', onPrivacy);
    window.addEventListener('vb:request-terms', onTerms);
    return () => {
      window.removeEventListener('vb:zoom-change', onZoom);
      window.removeEventListener('vb:request-upgrade', onUpgrade);
      window.removeEventListener('vb:request-license', onLicense);
      window.removeEventListener('vb:request-privacy', onPrivacy);
      window.removeEventListener('vb:request-terms', onTerms);
    };
  }, []);

  const pickTool = (t: 'redact' | 'pan') => {
    setTool(t);
    window.dispatchEvent(new CustomEvent('vb:tool-change', { detail: { tool: t } }));
  };
  const zoomEvt = (name: string) => window.dispatchEvent(new Event(name));

  const btn =
    'flex h-8 items-center rounded-sm px-2.5 text-[12px] font-semibold tracking-wide border border-transparent ' +
    'text-[#9aa4b0] hover:text-[#dfe3e8] hover:border-[#3a424c] transition-colors select-none';
  const active = 'border-[#c8a24a]/60 text-[#c8a24a] bg-[#c8a24a]/10';
  const hasFiles = state.files.length > 0;

  return (
    <>
    <header
      className={`flex h-12 shrink-0 items-center gap-2 border-b border-[#2c333c] bg-[#1b2026] px-3 ${className}`}
    >
      <span
        className="text-[15px] font-bold tracking-tight text-[#f4f5f2]"
        style={{ fontFamily: 'var(--font-display)' }}
        aria-label="VaultBates"
      >
        VaultBates
      </span>

      <span className="flex h-7 items-center gap-1.5 rounded-full border border-[#c8a24a]/40 bg-[#c8a24a]/10 px-3 text-[10.5px] font-semibold tracking-wide text-[#c8a24a]">
        <span className="size-1.5 rounded-full bg-[#c8a24a]" aria-hidden="true" />
        100% Local Processing — Files never leave your browser
      </span>

      <div className="mx-1 h-6 w-px bg-[#2c333c]" aria-hidden="true" />

      <div className="flex items-center gap-1" role="group" aria-label="Tools">
        <button
          type="button"
          className={`${btn} ${tool === 'redact' ? active : ''}`}
          onClick={() => pickTool('redact')}
          title="Drag on the page to draw a redaction box"
          aria-pressed={tool === 'redact'}
        >
          Redact
        </button>
        <button
          type="button"
          className={`${btn} ${tool === 'pan' ? active : ''}`}
          onClick={() => pickTool('pan')}
          title="Pan (or hold Space, or middle-drag)"
          aria-pressed={tool === 'pan'}
        >
          Pan
        </button>
      </div>

      <div className="flex items-center gap-1" role="group" aria-label="Zoom">
        <button type="button" className={btn} onClick={() => zoomEvt('vb:zoom-out')} title="Zoom out">
          &minus;
        </button>
        <button type="button" className={btn} onClick={() => zoomEvt('vb:zoom-fit')} title="Fit page width">
          Fit
        </button>
        <button type="button" className={btn} onClick={() => zoomEvt('vb:zoom-in')} title="Zoom in">
          +
        </button>
        <span className="w-10 text-center text-[12px] tabular-nums text-[#9aa4b0]">{zoomPct}%</span>
      </div>

      <div className="flex items-center gap-1" role="group" aria-label="History">
        <button
          type="button"
          className={btn}
          disabled={state.past.length === 0}
          onClick={() => dispatch({ type: 'boxes/undo' })}
          title="Undo (Ctrl+Z)"
        >
          Undo
        </button>
        <button
          type="button"
          className={btn}
          disabled={state.future.length === 0}
          onClick={() => dispatch({ type: 'boxes/redo' })}
          title="Redo (Ctrl+Shift+Z)"
        >
          Redo
        </button>
      </div>

      <div className="ml-auto flex items-center gap-2">
        <LicenseBadge />
        {onOpenClick && (
          <button
            type="button"
            className={`${btn} border-[#3a424c]`}
            onClick={onOpenClick}
            title="Add PDF files to the batch queue"
          >
            Open
          </button>
        )}
        <button
          type="button"
          className={`${btn} border-[#3a424c]`}
          onClick={() =>
            can('audit-log')
              ? downloadLog(state, 'csv')
              : window.dispatchEvent(
                  new CustomEvent<UpgradeDetail>('vb:request-upgrade', {
                    detail: { reason: 'audit-log' },
                  }),
                )
          }
          title={
            can('audit-log')
              ? 'Download redaction & Bates log (CSV)'
              : 'Pro feature — redaction & Bates audit log (CSV)'
          }
        >
          Log
        </button>
        <button
          type="button"
          disabled={!hasFiles}
          onClick={() =>
            (onRequestExport ??
              (() => window.dispatchEvent(new CustomEvent('vb:request-export'))))()
          }
          className="flex h-8 items-center rounded-sm bg-[#8e2f2f] px-4 text-[12px] font-bold tracking-wide text-[#f4f5f2] transition-colors hover:bg-[#a33b3b] disabled:opacity-40 disabled:pointer-events-none"
        >
          Export
        </button>
      </div>
    </header>

    {upgrade && (
      <UpgradeModal detail={upgrade} onClose={() => setUpgrade(null)} />
    )}
    {licenseOpen && (
      <LicenseModal onClose={() => setLicenseOpen(false)} />
    )}
    {privacyOpen && (
      <PrivacyModal onClose={() => setPrivacyOpen(false)} />
    )}
    {termsOpen && (
      <TermsModal onClose={() => setTermsOpen(false)} />
    )}
    </>
  );
}
