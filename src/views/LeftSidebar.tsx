import { useEffect, useMemo, useRef, useState } from 'react';
import { useVault } from '../store';
import type { DocState } from '../types';
import { getRecord, forgetDoc } from '../lib/docCache';
import { loadPdf, destroyDoc, type LoadedDoc } from '../lib/pdfDoc';
import { useThumbnails } from '../hooks/useThumbnails';

interface LeftSidebarProps extends React.HTMLAttributes<HTMLDivElement> {}

/**
 * LeftSidebar — Batch file list + page thumbnails
 *
 * - File list: each loaded PDF with page count, redaction count, remove
 *   button (forgets the docCache record for that fileKey; the pdfjs doc is
 *   released by useThumbnails cleanup)
 * - Thumbnails: lazy pdfjs canvases (~0.25 scale) for the current file;
 *   click a thumbnail to navigate; active page highlighted in brass
 */
export default function LeftSidebar(props: LeftSidebarProps) {
  const { state, dispatch } = useVault();
  const { files, currentFile, currentPage, boxes } = state;

  const currentDoc: DocState | undefined = files[currentFile];
  const currentKey = currentDoc?.fileKey;

  // pdfjs doc for the current file; the original bytes stay in docCache so
  // switching files just re-parses them. useThumbnails releases it on
  // replace/unmount.
  const [activeDoc, setActiveDoc] = useState<LoadedDoc | null>(null);
  useEffect(() => {
    if (!currentKey) {
      setActiveDoc(null);
      return;
    }
    const rec = getRecord(currentKey);
    if (!rec) return;
    let cancelled = false;
    loadPdf(rec.bytes.slice(0))
      .then((d) => {
        if (cancelled) {
          // Superseded before it became active: release it so the buffer
          // transferred to the pdfjs worker is not retained.
          try {
            destroyDoc(d.doc).catch(() => {});
          } catch {
            // destroyDoc may throw synchronously depending on the pdfjs build
          }
          return;
        }
        setActiveDoc(d);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [currentKey]);

  const { thumbs, renderThumb } = useThumbnails(activeDoc);

  // Progressive thumbnail rendering: pages render one at a time so a long
  // document does not block paint of the rail.
  const renderToken = useRef(0);
  useEffect(() => {
    if (!activeDoc) return;
    const token = ++renderToken.current;
    let cancelled = false;
    const run = async () => {
      for (let pn = 1; pn <= activeDoc.numPages; pn++) {
        if (cancelled || renderToken.current !== token) return;
        try {
          await renderThumb(pn);
        } catch {
          // doc destroyed mid-flight (file removed/switched) — stop here.
          return;
        }
        await new Promise((r) => setTimeout(r, 0));
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, [activeDoc, renderThumb]);

  // Redaction count per file (boxes are scoped by fileKey)
  const redactionCounts = useMemo(() => {
    const m = new Map<string, number>();
    for (const b of boxes) m.set(b.fileKey, (m.get(b.fileKey) ?? 0) + 1);
    return m;
  }, [boxes]);

  const handleFileClick = (fileIndex: number) => {
    dispatch({ type: 'navigate', file: fileIndex, page: 1 });
  };

  const handlePageClick = (pageNum: number) => {
    dispatch({ type: 'navigate', page: pageNum });
  };

  const handleRemoveFile = (e: React.MouseEvent, fileKey: string, fileIndex: number) => {
    e.stopPropagation();
    forgetDoc(fileKey);
    dispatch({ type: 'files/remove', fileIndex });
  };

  if (files.length === 0) {
    return (
      <div {...props} className="flex-1 flex flex-col overflow-y-auto bg-[var(--workspace-bg,#1b2026)]" role="complementary" aria-label="Batch queue and page thumbnails">
        <div className="p-4 text-center text-[var(--ink-muted,#9aa3ac)]">
          <p className="text-sm">No files loaded</p>
          <p className="text-xs mt-1">Drop PDFs or click Add Files</p>
        </div>
      </div>
    );
  }

  const thumbnails = currentDoc
    ? Array.from({ length: currentDoc.pageCount }, (_, i) => i + 1)
    : [];

  return (
    <div {...props} className="flex-1 flex flex-col overflow-hidden bg-[var(--workspace-bg,#1b2026)]" role="complementary" aria-label="Batch queue and page thumbnails">
      {/* File list header */}
      <div className="p-3 border-b border-[var(--border,#2d353d)] bg-[var(--workspace-bg,#1b2026)]">
        <h3 className="font-medium text-sm text-[var(--ink-muted,#9aa3ac)] uppercase tracking-wider">
          Batch Queue ({files.length})
        </h3>
      </div>

      {/* File list */}
      <div className="flex-1 overflow-y-auto" role="list" aria-label="Loaded PDF files">
        {files.map((doc: DocState, fileIndex: number) => {
          const count = redactionCounts.get(doc.fileKey) ?? 0;
          return (
            <div
              key={doc.fileKey}
              role="listitem"
              className={`w-full flex items-center gap-3 p-3 text-left transition-colors cursor-pointer ${
                fileIndex === currentFile
                  ? 'bg-[var(--brass,#c8a24a)]/10 border-r-2 border-[var(--brass,#c8a24a)]'
                  : 'hover:bg-[var(--border,#2d353d)]/50'
              }`}
              onClick={() => handleFileClick(fileIndex)}
              aria-current={fileIndex === currentFile ? 'true' : 'false'}
              aria-label={`${doc.fileName}, ${doc.pageCount} page${doc.pageCount !== 1 ? 's' : ''}, ${count} redaction${count !== 1 ? 's' : ''}${fileIndex === currentFile ? ', current' : ''}`}
            >
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-white truncate">{doc.fileName}</p>
                <p className="text-xs text-[var(--ink-muted,#9aa3ac)]">
                  {doc.pageCount} page{doc.pageCount !== 1 ? 's' : ''}
                  <span aria-hidden="true"> · </span>
                  {count} redaction{count !== 1 ? 's' : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={(e) => handleRemoveFile(e, doc.fileKey, fileIndex)}
                className="p-1.5 text-[var(--ink-muted,#9aa3ac)] hover:text-[var(--oxblood,#8e2f2f)] rounded-[3px] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--oxblood,#8e2f2f)] shrink-0"
                aria-label={`Remove ${doc.fileName}`}
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg>
              </button>
            </div>
          );
        })}
      </div>

      {/* Divider */}
      <div className="border-t border-[var(--border,#2d353d)]" aria-hidden="true" />

      {/* Page thumbnails for the current file */}
      <div className="flex-1 overflow-y-auto" role="list" aria-label={`${currentDoc?.fileName || 'Document'} pages`}>
        <div className="p-3 border-b border-[var(--border,#2d353d)] bg-[var(--workspace-bg,#1b2026)]">
          <h3 className="font-medium text-sm text-[var(--ink-muted,#9aa3ac)] uppercase tracking-wider">
            Pages ({thumbnails.length})
          </h3>
        </div>

        <div className="p-2 space-y-2">
          {thumbnails.map((pageNum) => {
            const thumb = thumbs.get(pageNum);
            const isActive = pageNum === currentPage;
            return (
              <button
                key={pageNum}
                type="button"
                onClick={() => handlePageClick(pageNum)}
                className={`w-full aspect-[4/3] relative bg-[var(--border,#2d353d)] rounded-[4px] overflow-hidden transition-all ${
                  isActive
                    ? 'ring-2 ring-[var(--brass,#c8a24a)] shadow-[0_0_0_1px_var(--brass,#c8a24a)]'
                    : 'hover:ring-1 hover:ring-[var(--brass,#c8a24a)]/50'
                }`}
                role="listitem"
                aria-current={isActive ? 'page' : 'false'}
                aria-label={`Page ${pageNum}${isActive ? ', current' : ''}`}
              >
                <div className="absolute inset-0 flex items-center justify-center p-1">
                  {thumb ? (
                    <canvas
                      ref={(el) => {
                        if (el && el.width !== thumb.width) {
                          el.width = thumb.width;
                          el.height = thumb.height;
                          el.getContext('2d')?.drawImage(thumb, 0, 0);
                        }
                      }}
                      className="max-w-full max-h-full object-contain bg-white"
                      aria-hidden="true"
                    />
                  ) : (
                    <span className="text-xs font-mono text-[var(--ink-muted,#9aa3ac)]">{pageNum}</span>
                  )}
                </div>
                {isActive && (
                  <div className="absolute top-1 right-1 w-4 h-4 rounded-full bg-[var(--brass,#c8a24a)] flex items-center justify-center" aria-hidden="true">
                    <svg className="w-2.5 h-2.5 text-[var(--workspace-bg,#1b2026)]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
