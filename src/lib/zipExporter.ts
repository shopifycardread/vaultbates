import JSZip from 'jszip';
import { exportOne, logToCsv, logToJson } from './exporter';
import type { ExportOptions, FileReport } from './exporter';
import { documentStamps } from './bates';
import { fileStartCursor } from './batesCursor';
import type { AppState } from '../types';

export interface ExportProgress {
  stage: 'idle' | 'flattening' | 'zipping' | 'downloading' | 'complete' | 'error';
  /** File currently being flattened (0-based) or the final output name. */
  currentFile: string;
  /** 0-based index of the file currently being flattened. */
  fileIndex: number;
  totalFiles: number;
  /** Total pages across all files. */
  totalPages: number;
  /** Pages processed so far (across all files). */
  pagesDone: number;
  error?: string;
}

export type ProgressCallback = (progress: ExportProgress) => void;

import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

/**
 * Run the full export pipeline for the current state. Everything is local:
 * - single file  -> one .pdf Blob
 * - multiple     -> <base>-vaultbates.zip containing each PDF plus
 *                   redaction-log.csv + redaction-log.json
 *
 * Free tier: exports first 5 pages + a notice page for files >5 pages.
 * Pro tier: exports all pages.
 *
 * Flattens file by file so progress can be reported per page, chaining the
 * Bates cursor the same way lib/exporter#exportBatch does
 * (cursor = last batesEnd + 1). Collision-proof zip names get a -2 suffix.
 */
export async function runExport(
  state: AppState,
  onProgress?: (currentPage: number, totalPages: number) => void,
): Promise<{ files: { name: string; blob: Blob }[]; log: FileReport[] }> {
  const keys = state.files.map((f) => f.fileKey);
  if (keys.length === 0) throw new Error('No files to export');

  const { isPro } = await import('../lib/license');
  const isProUser = isPro();

  const options: ExportOptions = {
    boxes: state.boxes,
    bates: state.bates,
    maxPages: isProUser ? undefined : 5,
  };

  const totalPages = state.files.reduce((sum, f) => sum + f.pageCount, 0);
  let pagesDone = 0;

  const out: { name: string; bytes: Uint8Array }[] = [];
  const log: FileReport[] = [];
  let cursor = state.batesCursor;
  let freeTierNoticeAdded = false;

  for (let i = 0; i < keys.length; i++) {
    const file = state.files[i];
    let filePagesDone = 0;
    const reportPage = () => {
      filePagesDone += 1;
      pagesDone += 1;
      onProgress?.(pagesDone, totalPages);
    };
    const { bytes, report: rep } = await exportOne(keys[i], options, cursor, reportPage);
    out.push({ name: `${file.fileName.replace(/\.pdf$/i, '')}-vaultbates.pdf`, bytes });
    log.push(rep);
    cursor = rep.batesEnd !== null ? rep.batesEnd + 1 : cursor;

    // Free tier: if file has >5 pages, add a notice page
    if (!isProUser && !freeTierNoticeAdded && file.pageCount > 5) {
      const noticeBytes = await createFreeTierNoticePage(file.pageCount, state.bates, cursor);
      out.push({ name: `${file.fileName.replace(/\.pdf$/i, '')}-vaultbates-notice.pdf`, bytes: noticeBytes });
      freeTierNoticeAdded = true;
    }
  }

  if (out.length === 1) {
    const name = out[0].name;
    const blob = new Blob([new Uint8Array(out[0].bytes).buffer], { type: 'application/pdf' });
    return { files: [{ name, blob }], log };
  }

  const zip = new JSZip();
  const used = new Set<string>();
  for (const f of out) {
    let name = f.name;
    let n = 1;
    while (used.has(name)) name = `${f.name.replace(/\.pdf$/i, '')}-${++n}.pdf`;
    used.add(name);
    zip.file(name, f.bytes);
  }
  zip.file('redaction-log.csv', logToCsv(log));
  zip.file('redaction-log.json', logToJson(log));

  const zipBlob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
  const zipName = `${state.files[0].fileName.replace(/\.pdf$/i, '')}-vaultbates.zip`;
  return { files: [{ name: zipName, blob: zipBlob }], log };
}

/**
 * Create a single-page PDF notice for free-tier users explaining the limit.
 */
async function createFreeTierNoticePage(
  totalPages: number,
  _batesConfig: ExportOptions['bates'],
  _batesCursor: number,
): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const boldFont = await pdf.embedFont(StandardFonts.HelveticaBold);
  const page = pdf.addPage([612, 792]); // Letter size

  const margin = 72;
  let y = 650;

  const drawText = (text: string, x: number, y: number, size: number, fontToUse = font, color = rgb(0, 0, 0)) => {
    page.drawText(text, { x, y, size, font: fontToUse, color });
  };

  // Header
  drawText('VaultBates — Free Tier Export Notice', margin, y, 22, boldFont);
  y -= 40;

  drawText('This document has been exported with the free tier of VaultBates.', margin, y, 14);
  y -= 25;

  drawText('The free tier allows:', margin, y, 14);
  y -= 22;
  drawText('• Up to 5 pages per document', margin + 20, y, 13);
  y -= 20;
  drawText('• One document at a time', margin + 20, y, 13);
  y -= 20;
  drawText('• Drag-to-draw redactions + Bates stamping', margin + 20, y, 13);
  y -= 30;

  drawText(`Your document has ${totalPages} pages. Only the first 5 pages are included in this export.`, margin, y, 14);
  y -= 30;

  drawText('Upgrade to Pro for:', margin, y, 14);
  y -= 22;
  drawText('• Unlimited pages per document', margin + 20, y, 13);
  y -= 20;
  drawText('• Unlimited documents in batch', margin + 20, y, 13);
  y -= 20;
  drawText('• Search & Redact (SSN, email, phone, keywords)', margin + 20, y, 13);
  y -= 20;
  drawText('• Redaction & Bates audit logs (CSV + JSON)', margin + 20, y, 13);
  y -= 30;

  drawText('Pricing:', margin, y, 14, boldFont);
  y -= 22;
  drawText('• Pro Monthly — $19/month', margin + 20, y, 13);
  y -= 20;
  drawText('• Pro Yearly — $99/year (save 56%)', margin + 20, y, 13);
  y -= 20;
  drawText('• Firm 5-Seat Pack — $79/month', margin + 20, y, 13);
  y -= 30;

  drawText('Visit vaultbates.pages.dev to upgrade. License validation sends only the key — never your PDFs.', margin, y, 12, font, rgb(0.3, 0.3, 0.3));

  return new Uint8Array(await pdf.save());
}

/**
 * Download a blob via a transient anchor click. Purely local — no upload.
 * ObjectURL is revoked after a short delay to prevent leaks.
 */
export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  // Revoke after a short delay to allow browser to process the download
  // Using requestAnimationFrame to ensure next frame, then a small timeout
  requestAnimationFrame(() => {
    setTimeout(() => URL.revokeObjectURL(url), 100);
  });
}

/**
 * Redaction & Bates log straight from the current state (no re-flattening):
 * counts redactions per fileKey and resolves each file's Bates range with
 * the same continuous-cursor rules the exporter uses.
 */
export function buildRedactionLog(state: AppState): FileReport[] {
  return state.files.map((f) => {
    const start = fileStartCursor(state.files, state.bates, state.batesCursor, f.fileKey);
    const { stamps } = documentStamps(state.bates, f.pageCount, start);
    return {
      fileName: f.fileName,
      pageCount: f.pageCount,
      redactions: state.boxes.filter((b) => b.fileKey === f.fileKey).length,
      batesStart:
        state.bates.enabled && stamps.length > 0 ? stamps[0].number : null,
      batesEnd:
        state.bates.enabled && stamps.length > 0
          ? stamps[stamps.length - 1].number
          : null,
    };
  });
}

/** Quick log download without re-exporting the PDFs. */
export function downloadLog(state: AppState, format: 'csv' | 'json' = 'csv'): void {
  const log = buildRedactionLog(state);
  const content = format === 'csv' ? logToCsv(log) : logToJson(log);
  const blob = new Blob([content], {
    type: format === 'csv' ? 'text/csv' : 'application/json',
  });
  const base = state.files[0]?.fileName.replace(/\.pdf$/i, '') || 'vaultbates';
  downloadBlob(blob, `${base}-redaction-log.${format}`);
}
