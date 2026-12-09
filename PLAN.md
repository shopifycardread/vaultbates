# VaultBates — PLAN

100% client-side PDF Redactor + Bates Stamper. No backend, no uploads, no external APIs, no AI calls. Vite + React 19 + TypeScript + Tailwind v4 (Vite plugin).

## Fixed decisions (do not re-decide)

### Coordinate contract (the whole app hinges on this)
- Redaction boxes are stored **in the page's UNROTATED PDF user space** (pt, bottom-left origin) — `types.ts` `RedactionBox.pdf: RectF` + `pageNum` (1-based) + `fileKey`.
- `lib/redact.ts` is the ONLY place that maps between PDF space and view space:
  - `refViewport(page)` → scale-1 viewport at rendered rotation (`page.rotate`).
  - `toViewBox(page, pdfBox)` → view-space rect (x right, y down, scale 1).
  - `viewPointsToPdfBox(page, p0, p1)` / `canvasDragToPdfBox(page, pxPerPoint, …)` → inverse.
- **pdfjs-dist v6 quirks (already verified against installed 6.5.438):**
  - `viewport.convertToViewportPoint(x,y)` is the renamed `convertFromPdfPoint` — v6 has NO `convertFromPdfPoint`.
  - `page.render({canvasContext, viewport, ...}).promise` (RenderTask).
  - `page.rotate` = rendered rotation; `page.view` = [x0,y0,x1,y1] unrotated.
  - Worker is wired in `lib/pdfDoc.ts` via `GlobalWorkerOptions.workerPort = new Worker(new URL('pdfjs-dist/build/pdf.worker.mjs', import.meta.url), {type:'module'})` + `workerSrc`. Do not add a CDN.
  - `getTextContent()` items: `{str, dir, transform:[a,b,c,d,e,f], width, height, fontName, hasEOL}` — baseline at (e,f); horizontal text band ≈ [e, f-0.25h, e+w, f+0.75h] (done in `pdfDoc.extractText`).
  - CMap/standard-font data URLs are NOT passed: fine for standard-font PDFs; if a scanned/ exotic PDF needs them, it degrades gracefully.
- **pdf-lib v1.17.1 quirks:** `page.setRotation(degrees(n))` (one arg); `embedJpg(Uint8Array)`; `copyPages(src, [i])`; `addPage([w,h])`; `embedFont(StandardFonts.Courier)`.

### True permanent redaction (non-negotiable)
`lib/exporter.ts` (already written): pages with boxes are re-rendered **unrotated at 200 DPI** via pdfjs→canvas, boxes burned solid black (+optional white label), JPEG-embedded into a FRESH pdf-lib page; original text operators are never copied → redacted text unrecoverable. Clean pages keep vector content via copyPages and get a vector Courier Bates stamp. Never ship a "vector-rectangle overlay" fake.

### Bates contract
`lib/bates.ts`: `documentStamps(config, numPages, startCursor)` → continuous numbering across batch; `stampAnchor(config, text, viewW, viewH)` returns top-left + baseline (view space, scale 1). `skipFirstPage` skips the cover (number not consumed). Export advances `batesCursor` per file.

### Store
`store.ts` `useVault()` reducer: files, currentFile/currentPage, boxes, past/future (undo/redo), bates config, batesCursor. `boxes/set` pushes to past. Components receive `{state, dispatch}`.

## View split
- `src/App.tsx` — hashless SPA: landing view by default; `#workspace` (or state after "Open workspace") → Workspace. Landing owns marketing + trust content; a single CTA opens the workspace.
- `src/views/Landing.tsx` — marketing entry. Requirements in the SEO agent brief.
- `src/views/Workspace.tsx` — 3-pane: left (batch file list + page thumbnails), center (zoomable/pannable canvas, drag-to-draw boxes, click select, delete, undo/redo, Bates live preview), right (tabs: Redaction list | Search & Redact | Bates Stamp). Top bar: trust pill "100% Local Processing — Files never leave your browser", zoom controls, Export button.
- `src/views/Viewer.tsx` (or equivalent) — canvas rendering via `lib/pdfDoc` + `lib/redact`; DPR-aware; zoom 25–400%; pan; overlay boxes from `state.boxes` filtered by current fileKey+page.

## Search & Redact (to build: `lib/search.ts`)
- Modes: custom keyword (case toggle), SSN (`\b\d{3}-\d{2}-\d{4}\b`), email, phone.
- Scan ALL pages of a file: `extractText` per page → line-grouping by y-band; match runs across concatenated plain text (per line); map match offsets back to item ranges → union of item bboxes per line span → one box per occurrence (merge same-line adjacent items).
- Each created box: `reason: 'PII'` default for SSN/email/phone, custom reason param for keywords; `matchedText` set; `burnLabel` off by default.
- Returns boxes to add (dedupe against existing by overlap) and a count summary for the UI.

## Export UX (to build: `lib/exportZip.ts` or inline in Workspace)
- One file → direct `.pdf` download (Blob). Multiple files → `jszip` → `<base>-vaultbates.zip` with per-file PDFs + `redaction-log.csv` + `redaction-log.json` (from `exporter.logToCsv/logToJson`).
- Per-file download button option too. Progress feedback (pages processed / total).

## Design directives (legal-grade, anti-SaaS-slop)
- Workspace: dark slate chrome (`#1b2026`), page canvas on a muted neutral, single accent = oxblood/ink red `#8e2f2f` for redactions + brass `#c8a24a` for Bates/active states. High contrast, 4px grid, Inter or system sans for UI, "Libre Baskerville"/serif for the wordmark only. No gradient heroes, no glassmorphism, no icon-grid.
- Landing: off-white paper `#f4f5f2`, ink `#101418`, oxblood accent. Typography-driven: big serif statement, tight factual copy, trust strip (zero-upload proof), 3-step "how it works", real feature table, FAQ (accordion), JSON-LD (SoftwareApplication + FAQPage + BreadcrumbList). Entity-rich copy (target: "client-side PDF redaction", "Bates stamping", "litigation holds", "discovery production"). OG/Twitter tags, canonical, robots.
- Load these skills: `frontend-design`, `web-design-guidelines`, `anti-ui-slop`, `canvas-design` (viewer agent), `seo-audit`, `ai-seo` (landing agent).

## Verification gates
1. `npm run build` clean (tsc + vite).
2. Runtime smoke: dev server, open app, load a generated test PDF (make one with pdf-lib in a throwaway script), add a box + Bates stamp, export, re-open output in pdfjs, assert redacted strings absent from extracted text and Bates string present.
3. Adversarial code review of exporter/geometry (does a rotated page export correctly? does skipFirstPage consume a number? does undo/redo restore box lists without stale fileKeys?).
4. SEO pass over rendered landing HTML (semantic tags, one H1, schema validity).
