import type { PDFPageProxy } from 'pdfjs-dist';
import { toViewBox } from '../lib/redact';
import type { AppState, RedactionBox } from '../types';

interface OverlayProps {
  page: PDFPageProxy;
  /** Render zoom (CSS px per point at scale 1 = this factor). */
  zoom: number;
  state: AppState;
  /** In-progress drag, in wrapper CSS px. */
  liveDrag: { x0: number; y0: number; x1: number; y1: number } | null;
  selectedId: string | null;
}

/**
 * Redaction-box layer, absolutely positioned over the rendered canvas.
 * Boxes come from state.boxes (fileKey + page filtered) mapped through
 * lib/redact `toViewBox` (view-space points) * zoom (-> wrapper CSS px),
 * so the layer stays in sync with the canvas at any zoom/rotation.
 */
export default function ViewerOverlay({
  page,
  zoom,
  state,
  liveDrag,
  selectedId,
}: OverlayProps) {
  const fileKey = state.files[state.currentFile]?.fileKey;
  const boxes: RedactionBox[] =
    fileKey !== undefined
      ? state.boxes.filter((b) => b.fileKey === fileKey && b.pageNum === state.currentPage)
      : [];

  return (
    <svg
      className="pointer-events-none absolute left-0 top-0"
      width={1}
      height={1}
      style={{ overflow: 'visible' }}
      aria-hidden="true"
    >
      {boxes.map((b) => {
        const vb = toViewBox(page, b.pdf);
        const x = vb.x * zoom;
        const y = vb.y * zoom;
        const w = vb.width * zoom;
        const h = vb.height * zoom;
        const sel = b.id === selectedId;
        return (
          <g key={b.id}>
            <rect
              x={x}
              y={y}
              width={w}
              height={h}
              fill="rgba(142,47,47,0.34)"
              stroke={sel ? '#c8a24a' : '#8e2f2f'}
              strokeWidth={sel ? 2.5 : 1.5}
            />
            {b.reason && (
              <text
                x={x + 5}
                y={y + Math.max(11, 10 * zoom)}
                fontSize={Math.max(9, 9 * zoom)}
                fill={sel ? '#c8a24a' : '#f4f5f2'}
                fontFamily="ui-monospace, monospace"
              >
                {b.reason}
              </text>
            )}
          </g>
        );
      })}
      {liveDrag && (
        <rect
          x={Math.min(liveDrag.x0, liveDrag.x1)}
          y={Math.min(liveDrag.y0, liveDrag.y1)}
          width={Math.abs(liveDrag.x1 - liveDrag.x0)}
          height={Math.abs(liveDrag.y1 - liveDrag.y0)}
          fill="rgba(200,162,74,0.18)"
          stroke="#c8a24a"
          strokeWidth={1.5}
          strokeDasharray="4 3"
        />
      )}
    </svg>
  );
}
