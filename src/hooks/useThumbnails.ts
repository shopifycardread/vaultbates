import { useCallback, useEffect, useRef, useState } from 'react';
import { destroyDoc, type LoadedDoc } from '../lib/pdfDoc';

const THUMB_SCALE = 0.25;

export interface UseThumbnails {
  /** Rendered thumbnails, keyed by 1-based page number. */
  thumbs: Map<number, HTMLCanvasElement>;
  /** Render (and cache) the thumbnail for one page. No-op if already cached. */
  renderThumb: (pageNum: number) => Promise<void>;
}

/**
 * Memoized pdfjs thumbnail rendering for one document.
 *
 * Canvases are rendered at ~0.25 scale and kept in a ref Map keyed by page
 * number; a state mirror of that Map drives the UI. The passed-in doc is
 * released via lib/pdfDoc#destroyDoc when it is replaced or the component
 * unmounts (e.g. the file was removed from the batch queue).
 */
export function useThumbnails(doc: LoadedDoc | null): UseThumbnails {
  const cacheRef = useRef<Map<number, HTMLCanvasElement>>(new Map());
  const [thumbs, setThumbs] = useState<Map<number, HTMLCanvasElement>>(
    () => cacheRef.current,
  );
  const docRef = useRef(doc);
  docRef.current = doc;

  const renderThumb = useCallback(async (pageNum: number) => {
    const d = docRef.current;
    if (!d) return;
    if (cacheRef.current.has(pageNum)) return;

    const page = await d.doc.getPage(pageNum);
    const viewport = page.getViewport({ scale: THUMB_SCALE, rotation: 0 });
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.floor(viewport.width));
    canvas.height = Math.max(1, Math.floor(viewport.height));
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    await page.render({ canvas, canvasContext: ctx, viewport }).promise;

    cacheRef.current.set(pageNum, canvas);
    setThumbs(new Map(cacheRef.current));
  }, []);

  // Replace or drop the doc (file removed / switched / unmount): clear the
  // thumbnail cache and release the pdfjs document.
  useEffect(() => {
    cacheRef.current.clear();
    setThumbs(new Map());
    return () => {
      if (!doc) return;
      try {
        destroyDoc(doc.doc).catch(() => {});
      } catch {
        // destroyDoc may throw synchronously depending on the pdfjs build
      }
    };
  }, [doc]);

  return { thumbs, renderThumb };
}
