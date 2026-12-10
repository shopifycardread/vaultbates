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
  error?: string;
}

export type ProgressCallback = (progress: ExportProgress) => void;

/**
 * Run the full export pipeline for the current state. Everything is local:
 * - single file  -> one .pdf Blob
 * - multiple     -> <base>-vaultbates.zip containing each PDF plus
 *                   redaction-log.csv + redaction-log.json
 *
 * Flattens file by file so progress can be reported per file, chaining the
 * Bates cursor the same way lib/exporter#exportBatch does
 * (cursor = last batesEnd + 1). Collision-proof zip names get a -2 suffix.
 */
export async function runExport(
  state: AppState,
  onProgress?: ProgressCallback,
): Promise<{ files: { name: string; blob: Blob }[]; log: FileReport[] }> {
  const keys = state.files.map((f) => f.fileKey);
  if (keys.length === 0) throw new Error('No files to export');

  const options: ExportOptions = { boxes: state.boxes, bates: state.bates };
  const report = (
    stage: ExportProgress['stage'],
    currentFile = '',
    fileIndex = 0,
    error?: string,
  ) =>
    onProgress?.({
      stage,
      currentFile,
      fileIndex,
      totalFiles: keys.length,
      ...(error ? { error } : {}),
    });

  const out: { name: string; bytes: Uint8Array }[] = [];
  const log: FileReport[] = [];
  let cursor = state.batesCursor;

  for (let i = 0; i < keys.length; i++) {
    const file = state.files[i];
    report('flattening', file.fileName, i);
    const { bytes, report: rep } = await exportOne(keys[i], options, cursor);
    out.push({ name: `${file.fileName.replace(/\.pdf$/i, '')}-vaultbates.pdf`, bytes });
    log.push(rep);
    cursor = rep.batesEnd !== null ? rep.batesEnd + 1 : cursor;
  }

  report('zipping', out.length === 1 ? out[0].name : '');

  if (out.length === 1) {
    const name = out[0].name;
    // Copy into a fresh ArrayBuffer so the bytes satisfy BlobPart under strict libs.
    const blob = new Blob([new Uint8Array(out[0].bytes).buffer], { type: 'application/pdf' });
    report('downloading', name);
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
  report('downloading', zipName);
  return { files: [{ name: zipName, blob: zipBlob }], log };
}

/**
 * Download a blob via a transient anchor click. Purely local — no upload.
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
  setTimeout(() => URL.revokeObjectURL(url), 1000);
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
