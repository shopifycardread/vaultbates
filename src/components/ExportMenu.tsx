import { useCallback, useState } from 'react';
import { useVault } from '../store';
import { can, exportGate } from '../lib/license';
import { runExport, downloadBlob, downloadLog } from '../lib/zipExporter';
import type { UpgradeDetail } from './UpgradeModal';

interface ExportMenuProps {
  className?: string;
  onProgress?: (current: number, total: number) => void;
}

/**
 * Export button + quick log download for the workspace top bar.
 * Single file -> "PDF"; batch -> "ZIP". Progress mirrors what the export
 * pipeline reports (page by page). All downloads are local Blobs.
 */
export function ExportMenu({ className = '', onProgress }: ExportMenuProps) {
  const { state } = useVault();
  const { files } = state;

  const [isExporting, setIsExporting] = useState(false);
  const [progress, setProgress] = useState<{ current: number; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isBatch = files.length > 1;

  const handleExport = useCallback(async () => {
    if (isExporting) return;
    const gate = exportGate(files);
    if (gate) {
      // Free-tier block: open the upgrade modal, do not export.
      window.dispatchEvent(
        new CustomEvent<UpgradeDetail>('vb:request-upgrade', { detail: gate }),
      );
      return;
    }
    setIsExporting(true);
    setError(null);
    try {
      const result = await runExport(state, (current, total) => {
        setProgress({ current, total });
        onProgress?.(current, total);
      });
      for (const { name, blob } of result.files) downloadBlob(blob, name);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Export failed';
      setError(message);
    } finally {
      setIsExporting(false);
      setTimeout(() => {
        setProgress(null);
        setError(null);
      }, 4000);
    }
  }, [state, isExporting, onProgress]);

  const handleLogDownload = useCallback(
    (format: 'csv' | 'json') => {
      if (!can('audit-log')) {
        window.dispatchEvent(
          new CustomEvent<UpgradeDetail>('vb:request-upgrade', {
            detail: { reason: 'audit-log' },
          }),
        );
        return;
      }
      try {
        downloadLog(state, format);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Log download failed');
      }
    },
    [state],
  );

  const isDisabled = files.length === 0 || isExporting;

  let progressText = '';
  if (progress && isExporting) {
    progressText = `Exporting… ${progress.current} / ${progress.total} pages`;
  }

  return (
    <div className={`relative flex items-center gap-2 ${className}`} role="group" aria-label="Export actions">
      <button
        onClick={handleExport}
        disabled={isDisabled}
        className={`px-4 py-2 rounded font-medium text-sm transition-colors ${
          isDisabled
            ? 'bg-white/5 text-white/30 cursor-not-allowed'
            : 'bg-[var(--brass,#c8a24a)] text-[var(--workspace-bg,#1b2026)] hover:opacity-90'
        }`}
        aria-busy={isExporting}
        aria-label={isBatch ? `Export ${files.length} files as ZIP` : 'Export PDF'}
        type="button"
      >
        {isExporting ? progressText || 'Exporting…' : isBatch ? 'Export ZIP' : 'Export PDF'}
      </button>

      {files.length > 0 && !isExporting && (
        <button
          onClick={() => handleLogDownload('csv')}
          className="px-3 py-2 rounded text-sm border border-[var(--border,#2d353d)] text-[var(--ink-muted,#9aa3ac)] hover:text-white hover:border-white/20 transition-colors"
          aria-label="Download redaction log as CSV"
          title="Redaction & Bates log (CSV), no re-export"
          type="button"
        >
          Log
        </button>
      )}

      {error && (
        <div
          className="absolute -bottom-12 left-0 bg-[var(--oxblood,#8e2f2f)] text-white px-3 py-1.5 rounded text-xs"
          role="alert"
          aria-live="polite"
        >
          {error}
        </div>
      )}
    </div>
  );
}
