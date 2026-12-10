import type { BatesConfig } from '../types';

export interface ResolvedBates {
  /** The stamp text, e.g. "CASE-000042". */
  text: string;
  /** 1-based physical page index the stamp belongs to. */
  pageNumber: number;
  /** Sequential number used (before prefix/suffix). */
  number: number;
}

export function stampTextFor(
  config: BatesConfig,
  number: number,
): string {
  const padded = String(number).padStart(config.pad, '0');
  return `${config.prefix}${padded}${config.suffix}`;
}

/**
 * The full ordered list of stamps for a document, in physical page order.
 * Returns { stamps, endCursor }: stamps carry the number to use, and
 * endCursor is what the next file in the batch starts from (continuous
 * numbering across the queue).
 */
export function documentStamps(
  config: BatesConfig,
  numPages: number,
  startCursor: number,
): { stamps: ResolvedBates[]; endCursor: number } {
  const stamps: ResolvedBates[] = [];
  let n = startCursor;
  for (let pageNum = 1; pageNum <= numPages; pageNum++) {
    const skip = config.skipFirstPage && pageNum === 1;
    if (skip) {
      // Cover letter: no number consumed, no stamp.
      continue;
    }
    stamps.push({ text: stampTextFor(config, n), pageNumber: pageNum, number: n });
    n += 1;
  }
  return { stamps, endCursor: n };
}

/**
 * Point-space position (top-left origin) of the stamp text on a page of the
 * given rendered size. `anchor` is the point-space position the text is
 * aligned from; we return the top-left corner of the text box so the canvas
 * / pdf-lib text draw can place it.
 *
 * Returns coordinates in UNROTATED PDF user space (bottom-left origin, points).
 * Caller must handle rotation if the output PDF page is rotated.
 */
export function stampAnchor(
  config: BatesConfig,
  text: string,
  pageW: number,
  pageH: number,
): { x: number; y: number; baseline: [number, number] } {
  // Approximate text advance at the chosen size.
  const fontSize = config.fontSize;
  const charW = fontSize * 0.6; // Helvetica-like monospace-ish average
  const textW = text.length * charW;

  let x = 0;
  if (config.position === 'bottom-left' || config.position === 'top-left')
    x = config.marginX;
  else if (config.position === 'bottom-center')
    x = (pageW - textW) / 2;
  else x = pageW - config.marginX - textW;

  // y in point-space bottom-left origin (PDF user space).
  // For bottom- positions, baseline is marginY from bottom edge.
  // For top- positions, baseline is pageH - marginY - fontSize*0.8 from bottom edge.
  let baselineY: number;
  if (config.position === 'bottom-right' || config.position === 'bottom-left' || config.position === 'bottom-center')
    baselineY = config.marginY;
  else
    baselineY = pageH - config.marginY - fontSize * 0.8;

  // Return baseline in PDF user space (bottom-left origin)
  return {
    x,
    y: baselineY + fontSize * 0.8, // top-left corner for reference
    baseline: [x, baselineY], // baseline in PDF user space
  };
}

export function previewStampsForPage(
  config: BatesConfig,
  numPages: number,
  currentPage: number,
  startCursor: number,
): ResolvedBates | null {
  const { stamps } = documentStamps(config, numPages, startCursor);
  return stamps.find((s) => s.pageNumber === currentPage) ?? null;
}
