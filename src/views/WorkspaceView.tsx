import { useEffect, useRef, useState } from 'react';
import { useVault } from '../store';
import { useLicense } from '../hooks/useLicense';
import { exportGate } from '../lib/license';
import { registerDoc } from '../lib/docCache';
import type { UpgradeDetail } from '../components/UpgradeModal';
import { loadPdf } from '../lib/pdfDoc';
import { downloadBlob } from '../lib/zipExporter';
import type { RedactionBox } from '../types';
import WorkspaceTopBar from './WorkspaceTopBar';
import LeftSidebar from './LeftSidebar';
import Viewer from './Viewer';
import RightPanel from './RightPanel';

/**
 * WorkspaceView — three-pane PDF redaction workspace.
 *
 * 56px top bar (the bar itself is 48px h-12 + this view owns the export
 * pipeline), then a 300px / flex / 320px grid.
 *
 * The sibling-built pieces communicate through window events:
 *   vb:create-box / vb:delete-box  — box mutations (the store owner writes)
 *   vb:request-export               — top bar's Export button
 * This view owns the store, so it translates those events into dispatches,
 * runs the export pipeline (lib/zipExporter), and loads dropped/selected
 * PDFs (docCache -> pdfjs -> files/add).
 */
export default function WorkspaceView() {
  const { state, dispatch } = useVault();
  const { isPro } = useLicense();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragDepth, setDragDepth] = useState(0);
  const [exportProgress, setExportProgress] = useState<{ current: number; total: number } | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;
  const isProRef = useRef(isPro);
  isProRef.current = isPro;

  // Load sample PDF from sessionStorage flag (set by landing page "Try with Sample Legal PDF" button)
  useEffect(() => {
    if (sessionStorage.getItem('vb:sample') === 'true' && state.files.length === 0) {
      sessionStorage.removeItem('vb:sample');
      loadSamplePdf();
    }
  }, []);

  // Fire the upgrade modal for a blocked free-tier operation.
  const requestUpgrade = (detail: UpgradeDetail) =>
    window.dispatchEvent(new CustomEvent('vb:request-upgrade', { detail }));

  // Load PDFs: arrayBuffer -> docCache.registerDoc -> loadPdf (password
  // retry once) -> files/add. Never leaves the device.
  // ENDOWMENT-EFFECT PAYWALL: Free users can upload, preview, draw redactions,
  // and configure Bates on full documents. Upgrade gate triggers at EXPORT time.
  const loadFiles = async (list: FileList | File[]) => {
    const pdfs = Array.from(list).filter(
      (f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf'),
    );
    for (const file of pdfs) {
      const bytes = await file.arrayBuffer();
      const cacheBytes = bytes.slice(0);
      let doc: import('../lib/pdfDoc').LoadedDoc;
      try {
        doc = await loadPdf(bytes);
      } catch (err) {
        if ((err as { name?: string }).name === 'PasswordException') {
          const password = window.prompt(
            `"${file.name}" is password-protected. Enter its password:`,
          );
          if (!password) continue;
          try {
            doc = await loadPdf(bytes, password);
          } catch {
            alert(`Could not open "${file.name}" with that password.`);
            continue;
          }
        } else {
          alert(`Could not open "${file.name}": ${String(err)}`);
          continue;
        }
      }
      const fileKey = registerDoc(file.name, cacheBytes);
      dispatch({
        type: 'files/add',
        docs: [
          {
            fileKey,
            fileIndex: stateRef.current.files.length,
            fileName: file.name,
            pageCount: doc.numPages,
            pages: Array.from({ length: doc.numPages }, (_, i) => i + 1),
          },
        ],
      });
    }
  };

  // Load a sample legal PDF for the "Try with Sample Legal PDF" button
  const loadSamplePdf = async () => {
    const { generateSampleLegalPdf } = await import('../lib/samplePdf');
    const pdfBytes = await generateSampleLegalPdf();
    const fileKey = registerDoc('sample-legal-production.pdf', pdfBytes);
    dispatch({
      type: 'files/add',
      docs: [{
        fileKey,
        fileIndex: stateRef.current.files.length,
        fileName: 'sample-legal-production.pdf',
        pageCount: 5,
        pages: [1, 2, 3, 4, 5],
      }],
    });
  };

  // Export pipeline (top bar's Export button dispatches vb:request-export).
  const handleExport = async () => {
    const s = stateRef.current;
    if (s.files.length === 0) return;
    // Free-tier gate (same rule as ExportMenu): batch or >5-page files are Pro.
    const gate = exportGate(s.files);
    if (gate) {
      requestUpgrade(gate);
      return;
    }

    const { runExport: runExportWithProgress } = await import('../lib/zipExporter');
    const { files, log } = await runExportWithProgress(s, (current, total) => {
      setExportProgress({ current, total });
    });

    for (const f of files) downloadBlob(f.blob, f.name);
    setExportProgress(null);
    const last = log[log.length - 1];
    if (last?.batesEnd !== null) dispatch({ type: 'cursor/set', n: last.batesEnd + 1 });
  };

  useEffect(() => {
    const onCreate = (e: Event) => {
      const box = (e as CustomEvent<{ box: import('../types').RedactionBox }>).detail?.box;
      if (!box) return;
      dispatch({ type: 'boxes/set', boxes: [...stateRef.current.boxes, box] });
    };
    const onDelete = (e: Event) => {
      const id = (e as CustomEvent<{ id: string }>).detail?.id;
      if (!id) return;
      dispatch({
        type: 'boxes/set',
        boxes: stateRef.current.boxes.filter((b: RedactionBox) => b.id !== id),
      });
    };
    const onExport = () => {
      handleExport().catch((err) => {
        console.error('VaultBates: export failed', err);
        alert(`Export failed: ${err instanceof Error ? err.message : String(err)}`);
      });
    };
    const onUndo = () => dispatch({ type: 'boxes/undo' });
    const onRedo = () => dispatch({ type: 'boxes/redo' });
    window.addEventListener('vb:create-box', onCreate);
    window.addEventListener('vb:delete-box', onDelete);
    window.addEventListener('vb:request-export', onExport);
    window.addEventListener('vb:undo', onUndo);
    window.addEventListener('vb:redo', onRedo);
    return () => {
      window.removeEventListener('vb:create-box', onCreate);
      window.removeEventListener('vb:delete-box', onDelete);
      window.removeEventListener('vb:request-export', onExport);
      window.removeEventListener('vb:undo', onUndo);
      window.removeEventListener('vb:redo', onRedo);
    };
  }, [dispatch]);

  // Whole-workspace drag-and-drop (over the empty-state overlay or the panes).
  const onDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer?.types.includes('Files')) setDragDepth((d) => d + 1);
  };
  const onDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setDragDepth((d) => Math.max(0, d - 1));
  };
  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragDepth(0);
    if (e.dataTransfer?.files.length) loadFiles(e.dataTransfer.files);
  };

  return (
    <div
      className="workspace-dark relative flex min-h-0 flex-1 flex-col"
      style={{ height: '100vh' }}
      onDragEnter={onDragEnter}
      onDragOver={(e) => e.preventDefault()}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
    >
      <WorkspaceTopBar onOpenClick={() => fileInputRef.current?.click()} />

      {exportProgress && (
        <div
          className="fixed top-12 left-1/2 -translate-x-1/2 z-50 w-[500px] max-w-[90vw] px-4"
          role="status"
          aria-live="polite"
        >
          <div className="rounded-[4px] border border-[#3a424c] bg-[#1b2026] p-4 shadow-[0_4px_24px_rgba(0,0,0,0.5)]">
            <div className="flex items-center justify-between text-sm mb-2">
              <span className="font-medium text-[#dfe3e8]">Exporting PDF…</span>
              <span className="text-[#9aa4b0] tabular-nums">{exportProgress.current} / {exportProgress.total} pages</span>
            </div>
            <div className="h-2 bg-[#2c333c] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#c8a24a] rounded-full transition-all duration-300 ease-out"
                style={{ width: `${Math.max(0, Math.min(100, (exportProgress.current / exportProgress.total) * 100))}%` }}
              />
            </div>
          </div>
        </div>
      )}

      <div className="flex min-h-0 flex-1">
        {/* Left — 300px: batch file list + page thumbnails */}
        <div className="flex w-[300px] shrink-0 min-h-0 border-r border-[#2c333c]">
          <LeftSidebar />
        </div>

        {/* Center — flex: zoomable/pannable page canvas */}
        <div className="relative min-w-0 min-h-0 flex-1 overflow-hidden">
          <Viewer />
        </div>

        {/* Right — 320px: redactions | search & redact | bates settings */}
        <div className="flex w-[320px] shrink-0 min-h-0 border-l border-[#2c333c]">
          <RightPanel />
        </div>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf,.pdf"
        multiple
        className="sr-only"
        onChange={(e) => {
          if (e.target.files?.length) loadFiles(e.target.files);
          e.target.value = '';
        }}
        aria-hidden="true"
      />

      {dragDepth > 0 && (
        <div
          className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-[#1b2026]/90"
          role="status"
          aria-live="polite"
        >
          <div className="rounded border-2 border-dashed border-[#c8a24a] px-10 py-6 text-lg font-medium text-[#c8a24a]">
            Drop PDFs to add to the batch
          </div>
        </div>
      )}

      {state.files.length === 0 && dragDepth === 0 && (
        <>
          {/* 3-step flow & description (pointer-events-none so drag events pass through) */}
          <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-8 p-8">
            <div className="w-full max-w-3xl mb-16">
              <ol className="grid grid-cols-1 md:grid-cols-3 gap-6" role="list">
                <li className="relative">
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2 w-10 h-10 rounded-[4px] bg-[var(--oxblood,#8e2f2f)] text-white flex items-center justify-center text-xl font-bold" aria-hidden="true">1</div>
                  <div className="pt-8 bg-[#1b2026]/80 border border-[#3a424c] rounded-[4px] p-5 text-center">
                    <h3 className="font-medium text-sm text-[#dfe3e8] mb-2">Drop or try sample</h3>
                    <p className="text-xs text-[#9aa4b0] leading-relaxed">Drag PDFs anywhere, click Open, or use the sample button below. Encrypted files prompt for password.</p>
                  </div>
                </li>
                <li className="relative">
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2 w-10 h-10 rounded-[4px] bg-[var(--oxblood,#8e2f2f)] text-white flex items-center justify-center text-xl font-bold" aria-hidden="true">2</div>
                  <div className="pt-8 bg-[#1b2026]/80 border border-[#3a424c] rounded-[4px] p-5 text-center">
                    <h3 className="font-medium text-sm text-[#dfe3e8] mb-2">Draw or Search-Redact</h3>
                    <p className="text-xs text-[#9aa4b0] leading-relaxed">Click-drag redaction boxes, or use Search &amp; Redact to auto-find SSNs, emails, phones, or keywords. Configure Bates stamping in the right panel.</p>
                  </div>
                </li>
                <li className="relative">
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2 w-10 h-10 rounded-[4px] bg-[var(--oxblood,#8e2f2f)] text-white flex items-center justify-center text-xl font-bold" aria-hidden="true">3</div>
                  <div className="pt-8 bg-[#1b2026]/80 border border-[#3a424c] rounded-[4px] p-5 text-center">
                    <h3 className="font-medium text-sm text-[#dfe3e8] mb-2">Export PDF/ZIP + log</h3>
                    <p className="text-xs text-[#9aa4b0] leading-relaxed">Flattened 200 DPI PDF with permanently burned redactions. CSV/JSON redaction log included. Multi-file batches download as ZIP.</p>
                  </div>
                </li>
              </ol>
            </div>
            <p className="text-xs text-[#9aa4b0]/70 text-center max-w-md">
              Loads a 5-page mock legal production with SSNs, emails, and phone numbers pre-filled. Test redaction and Bates stamping in seconds.
            </p>
          </div>
          {/* Sample button — NOT inside pointer-events-none, so clicks work reliably */}
          <button
            type="button"
            onClick={loadSamplePdf}
            className="absolute left-1/2 -translate-x-1/2 bottom-20 z-20 inline-flex items-center gap-2 px-6 py-3 text-base font-medium rounded-[4px] border-2 border-[var(--brass,#c8a24a)] bg-transparent text-[var(--brass,#c8a24a)] hover:bg-[var(--brass,#c8a24a)] hover:text-[var(--workspace-bg,#1b2026)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brass,#c8a24a)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--workspace-bg,#1b2026)] transition-colors"
            aria-label="Try VaultBates with a sample legal PDF"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
              <polyline points="14 2 14 8 20 8"/>
              <line x1="16" y1="13" x2="8" y2="13"/>
              <line x1="16" y1="17" x2="8" y2="17"/>
              <polyline points="10 9 9 9 8 9"/>
            </svg>
            Try with Sample Legal PDF
          </button>
        </>
      )}
    </div>
  );
}
