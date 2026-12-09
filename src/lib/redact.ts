import type * as pdfjs from 'pdfjs-dist';
import type { Rect, RectF } from '../types';

/**
 * Coordinate math shared by the interactive viewer and the export pipeline.
 *
 * Redaction boxes live in the page's UNROTATED PDF user space, bottom-left
 * origin, in points (72/inch). Both the viewer canvas and the 200-DPI
 * export canvas render the page in its natural (rotated) orientation, via a
 * PageViewport built at {scale: 1, rotation: page.rotate}:
 *
 *   unrotated PDF pt --convertToViewportPoint--> rotated view space (x right, y down)
 *
 * All logic runs in view space at scale 1; the render scale is applied only
 * at draw time, so the math is independent of zoom and export DPI.
 *
 * Note: pdfjs-dist v6 renamed convertFromPdfPoint -> convertToViewportPoint.
 */

export function refViewport(page: pdfjs.PDFPageProxy) {
  return page.getViewport({ scale: 1, rotation: page.rotate ?? 0 });
}

/** View-space (scale 1) dimensions of the page as rendered (rotated). */
export function renderedSize(
  page: pdfjs.PDFPageProxy,
): { width: number; height: number } {
  const v = refViewport(page);
  return { width: v.width, height: v.height };
}

/** Unrotated PDF-space box -> rotated view-space axis-aligned box. */
export function toViewBox(page: pdfjs.PDFPageProxy, box: RectF): Rect {
  const v = refViewport(page);
  const p0 = v.convertToViewportPoint(box.x0, box.y0);
  const p1 = v.convertToViewportPoint(box.x1, box.y1);
  const minX = Math.min(p0[0], p1[0]);
  const minY = Math.min(p0[1], p1[1]);
  const maxX = Math.max(p0[0], p1[0]);
  const maxY = Math.max(p1[1], p0[1]);
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}

/**
 * Two opposite view-space corners (scale 1) -> unrotated PDF-space box.
 * p0/p1 may be in either order.
 */
export function viewPointsToPdfBox(
  page: pdfjs.PDFPageProxy,
  p0: [number, number],
  p1: [number, number],
): RectF {
  const v = refViewport(page);
  const a = v.convertToPdfPoint(p0[0], p0[1]);
  const b = v.convertToPdfPoint(p1[0], p1[1]);
  return {
    x0: Math.min(a[0], b[0]),
    y0: Math.min(a[1], b[1]),
    x1: Math.max(a[0], b[0]),
    y1: Math.max(a[1], b[1]),
  };
}

/**
 * An on-canvas drag, in canvas pixels (top-left origin, already at the
 * current render scale * zoom), -> unrotated PDF-space box.
 */
export function canvasDragToPdfBox(
  page: pdfjs.PDFPageProxy,
  scalePxPerPoint: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
): RectF {
  return viewPointsToPdfBox(
    page,
    [x0 / scalePxPerPoint, y0 / scalePxPerPoint],
    [x1 / scalePxPerPoint, y1 / scalePxPerPoint],
  );
}

/** Enlarge a box slightly (pt) so anti-aliased glyph edges are covered. */
export function padBox(box: RectF, padPt = 1.5): RectF {
  return {
    x0: box.x0 - padPt,
    y0: box.y0 - padPt,
    x1: box.x1 + padPt,
    y1: box.y1 + padPt,
  };
}

/** Merge two boxes into one containing rect (unrotated PDF space). */
export function mergeBoxes(a: RectF, b: RectF): RectF {
  return {
    x0: Math.min(a.x0, b.x0),
    y0: Math.min(a.y0, b.y0),
    x1: Math.max(a.x1, b.x1),
    y1: Math.max(a.y1, b.y1),
  };
}
