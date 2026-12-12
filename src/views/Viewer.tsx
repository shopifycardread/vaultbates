import { useCallback, useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import type { PDFPageProxy } from 'pdfjs-dist';
import { useVault } from '../store';
import { getPage } from '../lib/pdfDoc';
import type { LoadedDoc } from '../lib/pdfDoc';
import { canvasDragToPdfBox, toViewBox } from '../lib/redact';
import type { RedactionBox } from '../types';
import ViewerOverlay from './ViewerOverlay';

export type Tool = 'redact' | 'pan';
export const ZOOM_MIN = 0.25;
export const ZOOM_MAX = 4;

export function clampZoom(z: number): number {
  return Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, z));
}

export interface ViewerApi {
  fitWidth: () => void;
}

interface ViewerProps {
  /** Pre-loaded pdfjs doc for the current file. When omitted, the Viewer loads
   *  the in-memory bytes for state.files[state.currentFile] itself. */
  doc?: LoadedDoc;
  apiRef?: RefObject<ViewerApi | null>;
}

type Drag =
  | { kind: 'draw'; x0: number; y0: number; x: number; y: number }
  | { kind: 'pan'; cx: number; cy: number; px: number; py: number };

const dprNow = () => window.devicePixelRatio || 1;

/**
 * Viewer — center-canvas page viewer: DPR-aware pdfjs render, zoom 25–400%,
 * wheel (Ctrl) zoom about cursor, wheel pan, Space/middle-drag pan, and
 * drag-to-draw redaction boxes (with a bare click to select/delete).
 *
 * px <-> pt transform (lives here once; the overlay mirrors it):
 *   page points (scale-1 view space, top-left origin) * zoom  = wrapper CSS px
 *   canvas backing store = CSS px * dpr
 *   lib/redact canvasDragToPdfBox wants canvas DEVICE px, so pointer coords
 *   (CSS px) are scaled by dpr before the call, and pxPerPoint is zoom * dpr.
 *
 * Zoom is held locally: the top bar talks to it through the window events
 * `vb:zoom-in` / `vb:zoom-out` / `vb:zoom-fit` (dispatched by WorkspaceTopBar);
 * `vb:tool-change` toggles redact/pan. `apiRef` (optional) exposes fitWidth()
 * for callers that prefer direct calls.
 */
export default function Viewer({ doc, apiRef }: ViewerProps) {
  const { state, dispatch } = useVault();
  const file = state.files[state.currentFile];
  const pageNum = state.currentPage;

  const containerRef = useRef<HTMLDivElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [info, setInfo] = useState<{ page: PDFPageProxy; w: number; h: number } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 24, y: 24 });
  const [tool, setTool] = useState<Tool>('redact');
  const [panning, setPanning] = useState(false);
  const [liveDrag, setLiveDrag] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(null);
  const [selected, setSelected] = useState<string | null>(null);

  const taskRef = useRef<ReturnType<PDFPageProxy['render']> | null>(null);
  const dragRef = useRef<Drag | null>(null);
  const spaceRef = useRef(false);

  // Live refs so window-level handlers never act on stale state.
  const panRef = useRef(pan);
  panRef.current = pan;
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;
  const infoRef = useRef(info);
  infoRef.current = info;
  const toolRef = useRef(tool);
  toolRef.current = tool;
  const stateRef = useRef(state);
  stateRef.current = state;
  const fileRef = useRef(file);
  fileRef.current = file;
  const pageNumRef = useRef(pageNum);
  pageNumRef.current = pageNum;
  const selectedRef = useRef(selected);
  selectedRef.current = selected;

  // Per-file pdfjs doc: loaded once from the in-memory original bytes.
  const [ownedDoc, setOwnedDoc] = useState<LoadedDoc | null>(null);
  const activeDoc: LoadedDoc | null = doc ?? ownedDoc;

  useEffect(() => {
    const key = fileRef.current?.fileKey;
    // Clean up previous doc
    if (ownedDoc) {
      const { destroyDoc } = require('../lib/pdfDoc');
      destroyDoc(ownedDoc.doc).catch(() => {});
    }
    setOwnedDoc(null);
    setInfo(null);
    if (!key) return;
    let cancelled = false;
    (async () => {
      const { loadPdf } = await import('../lib/pdfDoc');
      const { getRecord } = await import('../lib/docCache');
      const rec = getRecord(key);
      if (!rec) return;
      try {
        const l = await loadPdf(rec.bytes.slice(0));
        if (!cancelled) setOwnedDoc(l);
      } catch {
        console.error('VaultBates: failed to load PDF for viewer');
      }
    })();
    return () => {
      cancelled = true;
      if (ownedDoc) {
        // Dynamic import for cleanup - use void to suppress warning
        void import('../lib/pdfDoc').then(({ destroyDoc }) => {
          destroyDoc(ownedDoc.doc).catch(() => {});
        });
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file?.fileKey]);

  // DPR-aware render: backing store at zoom * dpr, CSS box at zoom.
  useEffect(() => {
    let cancelled = false;
    if (!activeDoc) return;
    getPage(activeDoc.doc, pageNum)
      .then((page) => {
        if (cancelled) return;
        const dp = dprNow();
        const vp = page.getViewport({ scale: zoom * dp, rotation: page.rotate ?? 0 });
        const canvas = canvasRef.current;
        if (!canvas) return;
        canvas.width = Math.max(1, Math.floor(vp.width));
        canvas.height = Math.max(1, Math.floor(vp.height));
        canvas.style.width = `${vp.width / dp}px`;
        canvas.style.height = `${vp.height / dp}px`;
        setInfo({ page, w: vp.width / dp, h: vp.height / dp });
        const task = page.render({
          canvas: canvasRef.current!,
          canvasContext: canvasRef.current!.getContext('2d')!,
          viewport: vp,
        });
        taskRef.current?.cancel();
        taskRef.current = task;
        task.promise.catch((err: unknown) => {
          if ((err as { name?: string })?.name !== 'RenderingCancelled') {
            console.error('VaultBates: page render failed', err);
          }
        });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      taskRef.current?.cancel();
    };
  }, [activeDoc, pageNum, zoom]);

  // New page or new file: clear selection, reset pan to a top-left gutter.
  useEffect(() => {
    setSelected(null);
    setLiveDrag(null);
    setPan({ x: 24, y: 24 });
  }, [pageNum, file?.fileKey]);

  // Broadcast zoom changes so WorkspaceTopBar's readout stays in sync.
  useEffect(() => {
    window.dispatchEvent(new CustomEvent('vb:zoom-change', { detail: { zoom } }));
  }, [zoom]);

  const fitWidth = useCallback(() => {
    const c = containerRef.current;
    const i = infoRef.current;
    if (!c || !i) return;
    const ptW = i.w / zoomRef.current; // rendered page width in points
    setZoom(clampZoom((c.clientWidth - 48) / ptW));
  }, []);

  // Window events dispatched by WorkspaceTopBar.
  useEffect(() => {
    const onEvt = (e: Event) => {
      const detail = (e as CustomEvent<{ tool?: Tool }>).detail;
      switch (e.type) {
        case 'vb:zoom-in':
          setZoom((z) => clampZoom(z * 1.25));
          break;
        case 'vb:zoom-out':
          setZoom((z) => clampZoom(z / 1.25));
          break;
        case 'vb:zoom-fit':
          fitWidth();
          break;
        case 'vb:tool-change':
          if (detail?.tool) setTool(detail.tool);
          break;
      }
    };
    window.addEventListener('vb:zoom-in', onEvt);
    window.addEventListener('vb:zoom-out', onEvt);
    window.addEventListener('vb:zoom-fit', onEvt);
    window.addEventListener('vb:tool-change', onEvt);
    return () => {
      window.removeEventListener('vb:zoom-in', onEvt);
      window.removeEventListener('vb:zoom-out', onEvt);
      window.removeEventListener('vb:zoom-fit', onEvt);
      window.removeEventListener('vb:tool-change', onEvt);
    };
  }, [fitWidth]);

  // Expose fitWidth through the optional ref (direct-call path).
  useEffect(() => {
    if (apiRef) {
      apiRef.current = { fitWidth };
    }
  }, [apiRef, fitWidth]);

  // Non-passive wheel: Ctrl/Meta+wheel zooms about the cursor, else pan.
  useEffect(() => {
    const c = containerRef.current;
    if (!c) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (e.ctrlKey || e.metaKey) {
        const r = c.getBoundingClientRect();
        const px = e.clientX - r.left;
        const py = e.clientY - r.top;
        const z = zoomRef.current;
        const nz = clampZoom(z * Math.exp(-e.deltaY * 0.0015));
        if (nz === z) return;
        // Keep the page point under the cursor stationary.
        const cx = (px - panRef.current.x) / z;
        const cy = (py - panRef.current.y) / z;
        setPan({ x: px - cx * nz, y: py - cy * nz });
        setZoom(nz);
      } else {
        const dx = e.shiftKey ? e.deltaY : e.deltaX;
        const dy = e.shiftKey ? 0 : e.deltaY;
        setPan((p) => ({ x: p.x - dx, y: p.y - dy }));
      }
    };
    c.addEventListener('wheel', onWheel, { passive: false });
    return () => c.removeEventListener('wheel', onWheel);
  }, []);

  // Space = temporary pan; Delete/Backspace = remove selection; Escape cancels.
  // Undo/Redo: Ctrl/Cmd+Z, Ctrl/Cmd+Shift+Z
  // Page navigation: ArrowLeft/ArrowRight
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;

      // Undo/Redo
      if ((e.ctrlKey || e.metaKey) && e.key === 'z') {
        if (e.shiftKey) {
          // Redo
          window.dispatchEvent(new CustomEvent('vb:redo'));
        } else {
          // Undo
          window.dispatchEvent(new CustomEvent('vb:undo'));
        }
        e.preventDefault();
        return;
      }

      if (e.code === 'Space') {
        if (t && t.tagName === 'BUTTON') (t as HTMLButtonElement).blur(); // stop space-clicking buttons
        if (!e.repeat) {
          spaceRef.current = true;
          e.preventDefault();
        }
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedRef.current) {
        e.preventDefault();
        window.dispatchEvent(
          new CustomEvent('vb:delete-box', { detail: { id: selectedRef.current } }),
        );
      } else if (e.key === 'Escape') {
        dragRef.current = null;
        setLiveDrag(null);
        setSelected(null);
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        // Page navigation
        e.preventDefault();
        const file = fileRef.current;
        if (!file) return;
        const current = pageNumRef.current;
        const next = e.key === 'ArrowLeft' ? Math.max(1, current - 1) : Math.min(file.pageCount, current + 1);
        if (next !== current) {
          dispatch({ type: 'navigate', page: next });
        }
      }
    };
    const up = (e: KeyboardEvent) => {
      if (e.code === 'Space') spaceRef.current = false;
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, [dispatch]);

  const localPoint = (e: { clientX: number; clientY: number }) => {
    const r = wrapRef.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const nativeEvent = e.nativeEvent;
    const isRealPointer = nativeEvent instanceof PointerEvent;
    const isPrimaryPointer = isRealPointer && nativeEvent.isPrimary === true && ['mouse', 'touch', 'pen'].includes(nativeEvent.pointerType);
    const target = e.currentTarget as HTMLElement | null;

    if (e.button === 1 || spaceRef.current || toolRef.current === 'pan') {
      e.preventDefault();
      dragRef.current = {
        kind: 'pan',
        cx: e.clientX,
        cy: e.clientY,
        px: panRef.current.x,
        py: panRef.current.y,
      };
      setPanning(true);
      if (isPrimaryPointer && target) {
        try {
          const pid = nativeEvent.pointerId;
          if (typeof pid === 'number') {
            target.setPointerCapture(pid);
          }
        } catch {
          // Ignore: simulated mouse events don't support pointer capture
        }
      }
      return;
    }
    if (e.button === 0 && toolRef.current === 'redact' && infoRef.current) {
      const p = localPoint(e);
      dragRef.current = { kind: 'draw', x0: p.x, y0: p.y, x: p.x, y: p.y };
      setLiveDrag({ x0: p.x, y0: p.y, x1: p.x, y1: p.y });
      if (isPrimaryPointer && target) {
        try {
          const pid = nativeEvent.pointerId;
          if (typeof pid === 'number') {
            target.setPointerCapture(pid);
          }
        } catch {
          // Ignore: simulated mouse events don't support pointer capture
        }
      }
    }
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d) return;
    if (d.kind === 'pan') {
      setPan({ x: d.px + (e.clientX - d.cx), y: d.py + (e.clientY - d.cy) });
    } else {
      const p = localPoint(e);
      d.x = p.x;
      d.y = p.y;
      setLiveDrag({ x0: d.x0, y0: d.y0, x1: p.x, y1: p.y });
    }
  };

  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const nativeEvent = e.nativeEvent;
    const isRealPointer = nativeEvent instanceof PointerEvent;
    const isPrimaryPointer = isRealPointer && nativeEvent.isPrimary === true && ['mouse', 'touch', 'pen'].includes(nativeEvent.pointerType);
    const target = e.currentTarget as HTMLElement | null;

    const d = dragRef.current;
    dragRef.current = null;
    setPanning(false);
    // Release pointer capture if we had it
    if (isPrimaryPointer && target) {
      try {
        const pid = nativeEvent.pointerId;
        if (typeof pid === 'number' && target.hasPointerCapture?.(pid)) {
          target.releasePointerCapture(pid);
        }
      } catch {
        // Ignore: simulated mouse events don't support pointer capture
      }
    }
    if (!d || d.kind !== 'draw') return;
    setLiveDrag(null);
    const infoNow = infoRef.current;
    const f = fileRef.current;
    if (!infoNow || !f) return;
    const z = zoomRef.current;
    const w = Math.abs(d.x - d.x0);
    const h = Math.abs(d.y - d.y0);
    if (w > 3 && h > 3) {
      // Commit: CSS px -> device px -> unrotated PDF space (see header).
      // No padBox here — the 200-DPI exporter pads when it burns the box,
      // so the overlay matches exactly what gets destroyed.
      const dp = dprNow();
      const s = z * dp;
      const view = infoNow.page.view ?? [0, 0, 612, 792];
      const pdfBox = canvasDragToPdfBox(
        infoNow.page,
        s,
        d.x0 * dp,
        d.y0 * dp,
        d.x * dp,
        d.y * dp,
      );
      const box: RedactionBox = {
        id: crypto.randomUUID(),
        fileKey: f.fileKey,
        pdf: pdfBox,
        pageRect: {
          x: view[0],
          y: view[1],
          width: view[2] - view[0],
          height: view[3] - view[1],
        },
        pageNum: pageNumRef.current,
        burnLabel: false,
      };
      window.dispatchEvent(new CustomEvent('vb:box-created', { detail: { box } }));
      dispatch({
        type: 'boxes/set',
        boxes: [...stateRef.current.boxes, box],
      });
    } else {
      // Bare click: hit-test boxes (last in list is topmost) and toggle selection.
      const mine: RedactionBox[] = stateRef.current.boxes.filter(
        (b: RedactionBox) => b.fileKey === f.fileKey && b.pageNum === pageNumRef.current,
      );
      const hit = [...mine].reverse().find((b) => {
        const vb = toViewBox(infoNow.page, b.pdf);
        return (
          d.x >= vb.x * z &&
          d.x <= (vb.x + vb.width) * z &&
          d.y >= vb.y * z &&
          d.y <= (vb.y + vb.height) * z
        );
      });
      setSelected(hit ? (selectedRef.current === hit.id ? null : hit.id) : null);
    }
  };

  // Box deletion: Delete/Backspace (below) and other components (right
  // panel delete buttons) dispatch `vb:delete-box` with the box id; this one
  // listener performs the boxes/set, and clears the selection if it was ours.
  useEffect(() => {
    const onDel = (e: Event) => {
      const id = (e as CustomEvent<{ id: string }>).detail?.id;
      if (!id) return;
      const s = stateRef.current;
      dispatch({
        type: 'boxes/set',
        boxes: s.boxes.filter((b: RedactionBox) => b.id !== id),
      });
      setSelected((cur) => (cur === id ? null : cur));
    };
    window.addEventListener('vb:delete-box', onDel);
    return () => window.removeEventListener('vb:delete-box', onDel);
  }, [dispatch]);

  const cursor = panning ? 'grabbing' : tool === 'pan' ? 'grab' : 'crosshair';

  return (
    <div ref={containerRef} className="absolute inset-0 overflow-hidden bg-[#242b33]">
      <div
        ref={wrapRef}
        className="absolute left-0 top-0"
        style={{
          transform: `translate(${pan.x}px, ${pan.y}px)`,
          width: info?.w ?? 0,
          height: info?.h ?? 0,
          cursor,
          touchAction: 'none',
        }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        {info && (
          <canvas
            ref={canvasRef}
            className="block bg-white shadow-[0_2px_18px_rgba(0,0,0,0.5)]"
          />
        )}
        {info && file && (
          <ViewerOverlay
            page={info.page}
            zoom={zoom}
            state={state}
            liveDrag={liveDrag}
            selectedId={selected}
          />
        )}
      </div>
      <span className="pointer-events-none absolute bottom-3 right-4 text-[11px] font-mono text-[#9aa4b0]">
        {Math.round(zoom * 100)}% · Page {file ? pageNum : 0} / {file?.pageCount ?? 0}
      </span>
      {!file && (
        <span className="absolute inset-0 flex items-center justify-center text-sm text-[#9aa4b0]">
          No document loaded — drop a PDF to begin
        </span>
      )}
    </div>
  );
}
