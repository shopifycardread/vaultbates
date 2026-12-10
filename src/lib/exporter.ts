import {
  PDFDocument,
  StandardFonts,
  rgb,
  degrees,
} from 'pdf-lib';
import type * as pdfjs from 'pdfjs-dist';
import { getRecord } from './docCache';
import { loadPdf } from './pdfDoc';
import { documentStamps, stampAnchor } from './bates';
import type { RedactionBox, BatesConfig } from '../types';

/**
 * TRUE PERMANENT REDACTION.
 *
 * Pages that carry redaction boxes are re-rendered at 200 DPI via
 * pdfjs -> canvas (UNROTATED orientation), the boxes are burned in as
 * solid-black pixels (plus optional white reason labels), and the resulting
 * image is embedded into a FRESH pdf-lib page. The original page's content
 * stream — the text operators that make redacted data extractable — is
 * never copied into the output, so redacted text is unrecoverable, not
 * just covered by a selectable black rectangle.
 *
 * Clean pages (no boxes) keep their original vector content via
 * copyPages, and receive a vector Courier Bates stamp only when one is
 * due, so file sizes stay small.
 *
 * Everything runs locally: the source bytes come from docCache, no
 * network is involved.
 */

const RASTER_SCALE = 200 / 72; // 200 DPI
const LABEL_FONT_PT = 7;
/** JPEG keeps multi-page outputs small; solid-black boxes compress losslessly in practice. */
const JPEG_QUALITY = 0.85;

/** Store original unrotated page dimensions at scale 1 for precision in coordinate math. */
interface PageDims {
  width: number;
  height: number;
}

export interface FileReport {
  fileName: string;
  pageCount: number;
  redactions: number;
  batesStart: number | null;
  batesEnd: number | null;
}

export interface ExportOutcome {
  files: { name: string; bytes: Uint8Array }[];
  log: FileReport[];
}

export interface ExportOptions {
  boxes: RedactionBox[];
  bates: BatesConfig;
  /** Maximum pages to export (for free tier gate). */
  maxPages?: number;
}

function hexRgb(hex: string): { r: number; g: number; b: number } {
  const s = hex.replace('#', '');
  const v = parseInt(s, 16);
  return {
    r: ((v >> 16) & 255) / 255,
    g: ((v >> 8) & 255) / 255,
    b: (v & 255) / 255,
  };
}

function stampColor(hex: string) {
  const { r, g, b } = hexRgb(hex);
  return rgb(r, g, b);
}

async function canvasToJpeg(canvas: HTMLCanvasElement): Promise<Uint8Array> {
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('canvas encode failed'))),
      'image/jpeg',
      JPEG_QUALITY,
    );
  });
  return new Uint8Array(await blob.arrayBuffer());
}

/** Rasterize one page (unrotated) with boxes/stamp burned in. */
async function rasterizePage(
  pageJ: pdfjs.PDFPageProxy,
  boxesForPage: RedactionBox[],
  stampText: string | null,
  config: BatesConfig,
): Promise<Uint8Array> {
  // Get unrotated dimensions at scale 1 for precision
  const unrotVp1 = pageJ.getViewport({ scale: 1, rotation: 0 });
  const dims: PageDims = { width: unrotVp1.width, height: unrotVp1.height };

  // Render at 200 DPI using ceil to preserve fractional pixel precision
  const unrot = pageJ.getViewport({ scale: RASTER_SCALE, rotation: 0 });
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(unrot.width);
  canvas.height = Math.ceil(unrot.height);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas unavailable');
  await pageJ.render({ canvas, canvasContext: ctx, viewport: unrot }).promise;

  // 1) Redaction boxes: padBox output is already unrotated PDF space, so
  // multiply by RASTER_SCALE and flip y for the canvas (top-left origin).
  ctx.save();
  for (const box of boxesForPage) {
    const pad = {
      x0: box.pdf.x0 - 1.5,
      y0: box.pdf.y0 - 1.5,
      x1: box.pdf.x1 + 1.5,
      y1: box.pdf.y1 + 1.5,
    };
    // Use stored original unrotated height for Y-flip precision
    const H = dims.height;
    const px = pad.x0 * RASTER_SCALE;
    const py = (H - pad.y1) * RASTER_SCALE;
    const pw = (pad.x1 - pad.x0) * RASTER_SCALE;
    const ph = (pad.y1 - pad.y0) * RASTER_SCALE;
    ctx.fillStyle = '#000';
    ctx.fillRect(Math.floor(px), Math.floor(py), Math.ceil(pw), Math.ceil(ph));
    if (box.burnLabel && box.reason) {
      ctx.fillStyle = '#fff';
      ctx.font = `bold ${Math.round(LABEL_FONT_PT * RASTER_SCALE)}px "Courier New", monospace`;
      ctx.textBaseline = 'top';
      ctx.fillText(box.reason, px + 3 * RASTER_SCALE, py + 1 * RASTER_SCALE);
    }
  }
  ctx.restore();

  // 2) Bates stamp (unrotated PDF space anchor -> canvas).
  if (stampText !== null) {
    const anchor = stampAnchor(config, stampText, dims.width, dims.height);
    // anchor.baseline is already in unrotated PDF user space, no conversion needed
    const H = dims.height;
    ctx.save();
    ctx.fillStyle = `#${config.color}`;
    ctx.font = `${Math.round(config.fontSize * RASTER_SCALE)}px "Courier New", monospace`;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(
      stampText,
      anchor.baseline[0] * RASTER_SCALE,
      (H - anchor.baseline[1]) * RASTER_SCALE,
    );
    ctx.restore();
  }

  return canvasToJpeg(canvas);
}

/**
 * Export one document. `batesCursor` is the number assigned to the first
 * stamped page; the returned report says what it ends on.
 * Optional onPage callback receives (currentPage, totalPages) for progress.
 */
export async function exportOne(
  fileKey: string,
  options: ExportOptions,
  batesCursor: number,
  onPage?: (currentPage: number, totalPages: number) => void,
): Promise<{ bytes: Uint8Array; report: FileReport }> {
  const rec = getRecord(fileKey);
  if (!rec) throw new Error(`Unknown document: ${fileKey}`);

  const srcBytes = new Uint8Array(rec.bytes.slice(0));
  const pdfjsDoc = await loadPdf(rec.bytes.slice(0));
  const src = await PDFDocument.load(srcBytes);

  const totalPages = src.getPageIndices().length;
  const maxPages = options.maxPages ?? totalPages;
  const pagesToExport = Math.min(totalPages, maxPages);

  const { stamps } = documentStamps(options.bates, pagesToExport, batesCursor);
  const stampByPage = new Map(stamps.map((s) => [s.pageNumber, s.text]));
  const boxesFor = (pn: number) =>
    options.boxes.filter((b) => b.fileKey === fileKey && b.pageNum === pn);

  const out = await PDFDocument.create();
  const font = await out.embedFont(StandardFonts.Courier);
  const color = stampColor(options.bates.color || '000000');

  let redactions = 0;
  const indices = src.getPageIndices();
  for (let i = 0; i < pagesToExport; i++) {
    const pn = i + 1;
    const pageJ = await pdfjsDoc.doc.getPage(pn);
    const rotate = pageJ.rotate ?? 0;
    const unrot = pageJ.getViewport({ scale: 1, rotation: 0 });
    const pageBoxes = boxesFor(pn);
    const stampText =
      options.bates.enabled && stampByPage.has(pn)
        ? stampByPage.get(pn)!
        : null;

    if (pageBoxes.length > 0) {
      redactions += pageBoxes.length;
      const jpeg = await rasterizePage(pageJ, pageBoxes, stampText, options.bates);
      const img = await out.embedJpg(jpeg);
      const page = out.addPage([unrot.width, unrot.height]);
      if (rotate !== 0) page.setRotation(degrees(rotate));
      page.drawImage(img, { x: 0, y: 0, width: unrot.width, height: unrot.height });
      onPage?.(pn, pagesToExport);
      continue;
    }

    const [copied] = await out.copyPages(src, [i]);
    out.addPage(copied);
    if (stampText !== null) {
      const unrotVp = pageJ.getViewport({ scale: 1, rotation: 0 });
      const anchor = stampAnchor(options.bates, stampText, unrotVp.width, unrotVp.height);
      // For copied pages, the page may have rotation. We need to transform
      // the unrotated PDF-space baseline to the rotated page's coordinate system.
      const rotate = pageJ.rotate ?? 0;
      let drawX = anchor.baseline[0];
      let drawY = anchor.baseline[1];
      if (rotate !== 0) {
        // pdf-lib copyPages preserves the original page rotation.
        // Transform from unrotated (bottom-left origin) to rotated page space.
        const W = unrotVp.width;
        const H = unrotVp.height;
        const blX = anchor.baseline[0];
        const blY = anchor.baseline[1];
        switch (rotate) {
          case 90:
            drawX = blY;
            drawY = W - blX;
            break;
          case 180:
            drawX = W - blX;
            drawY = H - blY;
            break;
          case 270:
            drawX = H - blY;
            drawY = blX;
            break;
        }
      }
      copied.drawText(stampText, {
        x: drawX,
        y: drawY,
        size: options.bates.fontSize,
        font,
        color,
      });
    }
    onPage?.(1, indices.length);
  }

  const finalBytes = await out.save();
  return {
    bytes: finalBytes,
    report: {
      fileName: rec.fileName,
      pageCount: indices.length,
      redactions,
      batesStart:
        options.bates.enabled && stamps.length > 0 ? stamps[0].number : null,
      batesEnd:
        options.bates.enabled && stamps.length > 0
          ? stamps[stamps.length - 1].number
          : null,
    },
  };
}

/** Export every document in `fileKeys` order; Bates numbering is continuous. */
export async function exportBatch(
  fileKeys: string[],
  options: ExportOptions,
  batesCursor: number,
): Promise<ExportOutcome> {
  const files: ExportOutcome['files'] = [];
  const log: FileReport[] = [];
  let cursor = batesCursor;
  for (const key of fileKeys) {
    const { bytes, report } = await exportOne(key, options, cursor);
    const base = report.fileName.replace(/\.pdf$/i, '');
    files.push({ name: `${base}-vaultbates.pdf`, bytes });
    log.push(report);
    if (report.batesEnd !== null) cursor = report.batesEnd + 1;
  }
  return { files, log };
}

export function logToCsv(log: FileReport[]): string {
  const head = 'file,pages,redactions,bates_start,bates_end\n';
  function esc(v: string | number | null | undefined): string {
    const s = String(v ?? '');
    // Always quote; double any embedded quotes
    return '"' + s.replace(/"/g, '""') + '"';
  }
  const rows = log
    .map((l) =>
      [esc(l.fileName), esc(l.pageCount), esc(l.redactions), esc(l.batesStart ?? ''), esc(l.batesEnd ?? '')].join(','),
    )
    .join('\n');
  return head + rows + '\n';
}

export function logToJson(log: FileReport[]): string {
  return JSON.stringify(log, null, 2);
}
