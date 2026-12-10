import { useEffect, useRef, useState } from 'react';
import { useVault } from '../store';
import { useLicense } from '../hooks/useLicense';
import { exportGate } from '../lib/license';
import { registerDoc } from '../lib/docCache';
import type { UpgradeDetail } from '../components/UpgradeModal';
import { loadPdf } from '../lib/pdfDoc';
import { runExport, downloadBlob } from '../lib/zipExporter';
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
  const stateRef = useRef(state);
  stateRef.current = state;
  const isProRef = useRef(isPro);
  isProRef.current = isPro;

  // Fire the upgrade modal for a blocked free-tier operation.
  const requestUpgrade = (detail: UpgradeDetail) =>
    window.dispatchEvent(new CustomEvent('vb:request-upgrade', { detail }));

  // Load PDFs: arrayBuffer -> docCache.registerDoc -> loadPdf (password
  // retry once) -> files/add. Never leaves the device.
  const loadFiles = async (list: FileList | File[]) => {
    const pdfs = Array.from(list).filter(
      (f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf'),
    );
    // stateRef re-renders per dispatch but not mid-loop, so count additions
    // locally for the multi-file gate (drop two PDFs at once on the free
    // tier: the second must still be blocked).
    const baseFiles = stateRef.current.files.length;
    let loaded = 0;
    for (const file of pdfs) {
      const bytes = await file.arrayBuffer();
      // docCache + LeftSidebar/Viewer each re-parse the bytes, but pdfjs
      // transfers (detaches) the buffer it is given, so hand them a copy.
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
      // Free-tier gate: block before registering/adding so a rejected file
      // leaks nothing.
      let block: UpgradeDetail | null = null;
      if (!isProRef.current) {
        if (baseFiles + loaded >= 1) block = { reason: 'multi-file' };
        else if (doc.numPages > 5) block = { reason: 'page-limit', pageCount: doc.numPages };
      }
      if (block) {
        requestUpgrade(block);
        continue;
      }
      loaded += 1;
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
    const { files, log } = await runExport(s);
    for (const f of files) downloadBlob(f.blob, f.name);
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
    window.addEventListener('vb:create-box', onCreate);
    window.addEventListener('vb:delete-box', onDelete);
    window.addEventListener('vb:request-export', onExport);
    return () => {
      window.removeEventListener('vb:create-box', onCreate);
      window.removeEventListener('vb:delete-box', onDelete);
      window.removeEventListener('vb:request-export', onExport);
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
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
          <div className="rounded border border-[#3a424c] bg-[#1b2026]/80 px-6 py-4 text-center">
            <p className="text-sm font-medium text-[#dfe3e8]">
              No documents loaded
            </p>
            <p className="mt-1 text-xs text-[#9aa4b0]">
              Drag PDFs anywhere here, or use Open in the top bar.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
