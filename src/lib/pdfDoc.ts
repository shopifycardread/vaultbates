import * as pdfjs from 'pdfjs-dist';

// pdfjs-dist v6 ships an ES-module worker. Vite rewrites the bare-specifier
// new URL(...) to the bundled asset URL (dev) / emitted asset (build).
// workerPort mirrors node_modules/pdfjs-dist/webpack.mjs — the helper pdfjs
// ships for bundlers. No CDN, no network fetch at runtime.
pdfjs.GlobalWorkerOptions.workerPort = new Worker(
  new URL('pdfjs-dist/build/pdf.worker.mjs', import.meta.url),
  { type: 'module' },
);
// Fallback for paths that instantiate without the port.
pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.mjs',
  import.meta.url,
).toString();

export const pdfjsLib = pdfjs;

export interface LoadedDoc {
  doc: pdfjs.PDFDocumentProxy;
  /** Total page count (matches 1-based getPage()). */
  numPages: number;
}

/**
 * Load a PDF from an in-memory ArrayBuffer (file never leaves the device).
 * For an encrypted PDF the promise rejects with name "PasswordException";
 * call again with { password } to retry.
 */
export async function loadPdf(
  buffer: ArrayBuffer,
  password?: string,
): Promise<LoadedDoc> {
  const data = new Uint8Array(buffer);
  const task = pdfjsLib.getDocument({
    data,
    ...(password ? { password } : {}),
  });
  const doc = await task.promise;
  return { doc, numPages: doc.numPages };
}

/** pdfjs page numbers are 1-based. */
export function getPage(
  doc: pdfjs.PDFDocumentProxy,
  pageNum: number,
): Promise<pdfjs.PDFPageProxy> {
  return doc.getPage(pageNum);
}

// Structural subset of pdfjs TextItem (not re-exported from the v6 main entry).
interface PdfTextItem {
  str?: string;
  transform?: number[];
  width?: number;
  height?: number;
  hasEOL?: boolean;
}

export interface TextItem {
  str: string;
  /** Bounding box in the page's UNROTATED user space, bottom-left origin, pt. */
  bbox: [number, number, number, number]; // [x0, y0, x1, y1]
  width: number;
  height: number;
  hasEOL: boolean;
}

export interface PageText {
  items: TextItem[];
  /** Page text concatenated, in content order. */
  plain: string;
  /** Rendered rotation of the page in degrees. */
  rotation: number;
  /** Raw pdfjs items, kept for consumers that need transform/width/height. */
  raw: PdfTextItem[];
}

/**
 * Text-layer coordinates for Search & Redact.
 *
 * pdfjs gives each item a baseline transform [a,b,c,d,e,f]: e,f is the text
 * origin (start of the baseline) and width/height are the advance and line
 * height. For horizontal text we approximate the bbox as:
 *   x0 = e,  x1 = e + width,  y0 = f - 0.25*height,  y1 = f + 0.75*height
 * which covers the ascender-to-descender band of the glyphs. Vertical and
 * rotated text (b != 0) falls back to a square around the baseline; the
 * redaction rasterizer enlarges boxes slightly, so the coverage holds.
 */
export async function extractText(
  page: pdfjs.PDFPageProxy,
): Promise<PageText> {
  const content = await page.getTextContent();
  const raw = content.items as unknown as PdfTextItem[];
  const items: TextItem[] = [];
  for (const item of raw) {
    if (typeof item.str !== 'string') continue;
    const tf = item.transform ?? [1, 0, 0, 1, 0, 0];
    const [a, b, , , e, f] = tf;
    const w = item.width ?? 0;
    const h = item.height ?? 0;
    const horizontal = Math.abs(b) < 1e-6;
    let bbox: [number, number, number, number];
    if (horizontal) {
      bbox = [e, f - 0.25 * h, e + Math.abs(a || 1) * w, f + 0.75 * h];
    } else {
      // Rotated/vertical text: square the band around the baseline.
      const r = Math.max(w, h);
      bbox = [e - r, f - r, e + r, f + r];
    }
    if (bbox[0] > bbox[2]) [bbox[0], bbox[2]] = [bbox[2], bbox[0]];
    if (bbox[1] > bbox[3]) [bbox[1], bbox[3]] = [bbox[3], bbox[1]];
    items.push({
      str: item.str,
      bbox,
      width: w,
      height: h,
      hasEOL: Boolean(item.hasEOL),
    });
  }
  const plain = raw
    .map((it) => (typeof it.str === 'string' ? it.str : ''))
    .join('');
  return { items, plain, rotation: 0, raw };
}

export function destroyDoc(doc: pdfjs.PDFDocumentProxy): Promise<void> {
  // v6 dropped destroy() from PDFDocumentProxy; cleanup() releases pages.
  return doc.cleanup() as Promise<void>;
}
