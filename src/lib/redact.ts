import type * as pdfjs from 'pdfjs-dist';
import type { Rect, RectF } from '../types';

/**
 * Coordinate math shared by the interactive viewer and the export pipeline.
 *
 * Redaction boxes live in the page's UNROTATED PDF user space, bottom-left
 * origin, in points (72/inch). Both the viewer canvas and the 200-DPI
 * export canvas render the page in its natural (rotated) orientation.
 *
 * We use explicit rotation handling with the unrotated viewport dimensions
 * (from page.getViewport({scale:1, rotation:0})) rather than relying on
 * the rotated viewport's conversion methods, to avoid axis-aligned
 * min/max pitfalls on 90°/270° pages.
 */

function unrotViewport(page: pdfjs.PDFPageProxy) {
  return page.getViewport({ scale: 1, rotation: 0 });
}

function rotViewport(page: pdfjs.PDFPageProxy) {
  return page.getViewport({ scale: 1, rotation: page.rotate ?? 0 });
}

/** View-space (scale 1) dimensions of the page as rendered (rotated). */
export function renderedSize(
  page: pdfjs.PDFPageProxy,
): { width: number; height: number } {
  const v = rotViewport(page);
  return { width: v.width, height: v.height };
}

/**
 * Unrotated PDF-space box -> rotated view-space axis-aligned box.
 * Uses explicit rotation math on the unrotated viewport dimensions.
 * For rotation=0:   (x, y) -> (x, H-y)
 * For rotation=90:  (x, y) -> (y, x)
 * For rotation=180: (x, y) -> (W-x, y)
 * For rotation=270: (x, y) -> (H-y, W-x)
 * where W=unrot.width, H=unrot.height.
 */
export function toViewBox(page: pdfjs.PDFPageProxy, box: RectF): Rect {
  const u = unrotViewport(page);
  const rot = (page.rotate ?? 0) % 360;
  const W = u.width;
  const H = u.height;
  const x0 = box.x0;
  const y0 = box.y0;
  const x1 = box.x1;
  const y1 = box.y1;

  let vx0: number, vy0: number, vx1: number, vy1: number;
  switch (rot) {
    case 0:
      vx0 = x0; vy0 = H - y1;
      vx1 = x1; vy1 = H - y0;
      break;
    case 90:
      vx0 = y0; vy0 = x0;
      vx1 = y1; vy1 = x1;
      break;
    case 180:
      vx0 = W - x1; vy0 = y1;
      vx1 = W - x0; vy1 = y0;
      break;
    case 270:
      vx0 = H - y1; vy0 = W - x1;
      vx1 = H - y0; vy1 = W - x0;
      break;
    default:
      // Fallback: use pdfjs conversion (shouldn't happen for multiples of 90)
      const v = rotViewport(page);
      const p0 = v.convertToViewportPoint(x0, y0);
      const p1 = v.convertToViewportPoint(x1, y1);
      return {
        x: Math.min(p0[0], p1[0]),
        y: Math.min(p0[1], p1[1]),
        width: Math.abs(p1[0] - p0[0]),
        height: Math.abs(p1[1] - p0[1]),
      };
  }
  return {
    x: Math.min(vx0, vx1),
    y: Math.min(vy0, vy1),
    width: Math.abs(vx1 - vx0),
    height: Math.abs(vy1 - vy0),
  };
}

/**
 * Two opposite view-space corners (scale 1) -> unrotated PDF-space box.
 * Inverse of toViewBox.
 */
export function viewPointsToPdfBox(
  page: pdfjs.PDFPageProxy,
  p0: [number, number],
  p1: [number, number],
): RectF {
  const u = unrotViewport(page);
  const rot = (page.rotate ?? 0) % 360;
  const W = u.width;
  const H = u.height;

  function inv(vx: number, vy: number): [number, number] {
    switch (rot) {
      case 0:
        return [vx, H - vy];
      case 90:
        return [vy, vx];
      case 180:
        return [W - vx, vy];
      case 270:
        return [H - vy, W - vx];
      default:
        // Fallback
        const v = rotViewport(page);
        const pdf = v.convertToPdfPoint(vx, vy);
        return [pdf[0], pdf[1]];
    }
  }

  const a = inv(p0[0], p0[1]);
  const b = inv(p1[0], p1[1]);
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
