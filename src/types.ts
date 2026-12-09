/**
 * VaultBates shared data model.
 *
 * Coordinate spaces:
 * - Redaction boxes are stored in PDF user-space points (72pt = 1 inch),
 *   bottom-left origin, unrotated page. Export converts these to the
 *   rendered (rotated) canvas space so stamps/boxes align with what the
 *   viewer showed.
 * - The viewer converts between canvas pixels and PDF space via
 *   redact.ts helpers (viewport + inverse).
 */

export type Point = { x: number; y: number };
export type Rect = { x: number; y: number; width: number; height: number };
export type RectF = { x0: number; y0: number; x1: number; y1: number };

export interface RedactionBox {
  id: string;
  /** Key of the source document (see DocState.fileKey). */
  fileKey: string;
  /** PDF user-space points, unrotated, bottom-left origin. */
  pdf: RectF;
  /** PDF-space x0/y0 at the time of creation (for undo labels). */
  pageRect: { x: number; y: number; width: number; height: number };
  /** 1-based page index. */
  pageNum: number;
  /** Optional human label (e.g. "PII", "Confidential"). */
  reason?: string;
  /** When true, the reason is burned into the PDF in white over the black box. */
  burnLabel?: boolean;
  /** Text that matched, if the box came from search. */
  matchedText?: string;
}

export type BatesPosition =
  | 'bottom-right'
  | 'bottom-left'
  | 'bottom-center'
  | 'top-right'
  | 'top-left';

export interface BatesConfig {
  enabled: boolean;
  prefix: string;
  start: number;
  pad: number;
  suffix: string;
  position: BatesPosition;
  /** pt, e.g. 10–24. */
  fontSize: number;
  /** pt distance from the selected edge/corner. */
  marginX: number;
  marginY: number;
  /** RRGGBB, no hash. */
  color: string;
  /** Skip the first physical page (cover letter) when true. */
  skipFirstPage: boolean;
}

export interface DocState {
  /** Stable unique key for this document (used to scope redaction boxes). */
  fileKey: string;
  fileIndex: number;
  fileName: string;
  pageCount: number;
  pages: number[];
}

export interface AppState {
  files: DocState[];
  currentFile: number;
  currentPage: number; // 1-based
  boxes: RedactionBox[];
  /** History of box-arrays, for undo/redo. */
  past: RedactionBox[][];
  future: RedactionBox[][];
  bates: BatesConfig;
  /** Continuous numbering cursor shared across the batch queue. */
  batesCursor: number;
}

export function defaultBates(): BatesConfig {
  return {
    enabled: true,
    prefix: 'CASE-',
    start: 1,
    pad: 6,
    suffix: '',
    position: 'bottom-right',
    fontSize: 12,
    marginX: 36,
    marginY: 36,
    color: '000000',
    skipFirstPage: false,
  };
}

export function initialState(): AppState {
  return {
    files: [],
    currentFile: -1,
    currentPage: 1,
    boxes: [],
    past: [],
    future: [],
    bates: defaultBates(),
    batesCursor: 1,
  };
}

export type AppStatePatch = Partial<
  Pick<
    AppState,
    'currentFile' | 'currentPage' | 'bates' | 'batesCursor' | 'files'
  >
> & {
  /** Replace the full box list; pushes current onto past, clears future. */
  setBoxes?: RedactionBox[];
};
