import type { PageText, TextItem } from './pdfDoc';
import type { RedactionBox } from '../types';

/** Match result within a line span. */
export interface MatchSpan {
  /** Page number (1-based). */
  pageNum: number;
  /** Unrotated PDF-space bounding box covering the matched text. */
  pdf: { x0: number; y0: number; x1: number; y1: number };
  /** The matched text string. */
  matchedText: string;
  /** Reason label for the box. */
  reason: string;
}

/** Preset pattern type. */
export type PresetType = 'custom' | 'ssn' | 'email' | 'phone';

/** Pattern definition for presets. */
interface PatternDef {
  regex: RegExp;
  reason: string;
}

const PRESET_PATTERNS: Record<Exclude<PresetType, 'custom'>, PatternDef> = {
  ssn: {
    regex: /\b\d{3}-\d{2}-\d{4}\b/g,
    reason: 'PII',
  },
  email: {
    regex: /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g,
    reason: 'PII',
  },
  phone: {
    regex: /\b(?:\+?1[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}\b/g,
    reason: 'PII',
  },
};

/** Tolerance for grouping items on the same visual line (points). */
const LINE_Y_TOLERANCE = 3;

/**
 * Build searchable lines from page text items.
 * Items are grouped by Y coordinate (baseline) with tolerance, then sorted by X.
 * Returns lines with text concatenated in left-to-right order, bboxes in same order,
 * and itemLengths matching the text items' str.length.
 */
function buildLines(items: TextItem[]): { text: string; bboxes: { x0: number; y0: number; x1: number; y1: number }[]; itemLengths: number[] }[] {
  if (items.length === 0) return [];

  // Sort items by Y descending (top to bottom in PDF space where y=0 is bottom)
  const sorted = [...items].sort((a, b) => b.bbox[1] - a.bbox[1]);

  const groups: TextItem[][] = [];
  let current: TextItem[] = [sorted[0]];
  for (let i = 1; i < sorted.length; i++) {
    const dy = Math.abs(sorted[i].bbox[1] - sorted[i - 1].bbox[1]);
    if (dy <= LINE_Y_TOLERANCE) {
      current.push(sorted[i]);
    } else {
      groups.push(current);
      current = [sorted[i]];
    }
  }
  groups.push(current);

  // For each group, sort by X and build line with text + bboxes + itemLengths in left-to-right order
  return groups.map(group => {
    const lineItems = [...group].sort((a, b) => a.bbox[0] - b.bbox[0]);
    return {
      text: lineItems.map(i => i.str).join(''),
      bboxes: lineItems.map(i => ({ x0: i.bbox[0], y0: i.bbox[1], x1: i.bbox[2], y1: i.bbox[3] })),
      itemLengths: lineItems.map(i => i.str.length),
    };
  });
}

/**
 * Find all matches of a pattern in the page's plain text,
 * map back to character offsets, then to bbox ranges per line span.
 * Uses the line's own bboxes and itemLengths for accurate offset mapping.
 */
function findMatchesInPage(
  pageNum: number,
  pageText: PageText,
  pattern: RegExp,
  reason: string,
): MatchSpan[] {
  const lines = buildLines(pageText.items);
  const results: MatchSpan[] = [];
  let charOffset = 0;

  for (const line of lines) {
    const lineText = line.text;
    const lineStart = charOffset;
    const matches = lineText.matchAll(pattern);

    for (const m of matches) {
      if (m.index === undefined) continue;
      const matchStart = lineStart + m.index;
      const matchEnd = matchStart + m[0].length;

      // Map character offsets to bbox indices using itemLengths
      let running = lineStart;
      let bboxIdxStart = -1;
      let bboxIdxEnd = -1;

      for (let i = 0; i < line.bboxes.length; i++) {
        const itemLen = line.itemLengths[i] ?? 1;
        const itemEnd = running + itemLen;
        if (bboxIdxStart === -1 && matchStart < itemEnd) bboxIdxStart = i;
        if (matchEnd <= itemEnd && bboxIdxEnd === -1) bboxIdxEnd = i;
        running = itemEnd;
      }
      if (bboxIdxStart === -1) bboxIdxStart = 0;
      if (bboxIdxEnd === -1) bboxIdxEnd = line.bboxes.length - 1;

      // Union of bboxes from bboxIdxStart to bboxIdxEnd
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (let i = bboxIdxStart; i <= bboxIdxEnd; i++) {
        const b = line.bboxes[i];
        x0 = Math.min(x0, b.x0);
        y0 = Math.min(y0, b.y0);
        x1 = Math.max(x1, b.x1);
        y1 = Math.max(y1, b.y1);
      }
      if (x0 < x1 && y0 < y1) {
        results.push({ pageNum, pdf: { x0, y0, x1, y1 }, matchedText: m[0], reason });
      }
    }
    charOffset += lineText.length;
  }
  return results;
}

/**
 * Dedupe new boxes against existing: skip if 90%+ overlap with any existing box
 * on same page AND same fileKey.
 */
function dedupeBoxes(
  newBoxes: MatchSpan[],
  existingBoxes: RedactionBox[],
  fileKey: string,
): MatchSpan[] {
  return newBoxes.filter((nb) => {
    const existing = existingBoxes.filter(
      (eb) => eb.fileKey === fileKey && eb.pageNum === nb.pageNum,
    );
    for (const eb of existing) {
      const ix0 = Math.max(nb.pdf.x0, eb.pdf.x0);
      const iy0 = Math.max(nb.pdf.y0, eb.pdf.y0);
      const ix1 = Math.min(nb.pdf.x1, eb.pdf.x1);
      const iy1 = Math.min(nb.pdf.y1, eb.pdf.y1);
      if (ix1 <= ix0 || iy1 <= iy0) continue;
      const inter = (ix1 - ix0) * (iy1 - iy0);
      const areaNew = (nb.pdf.x1 - nb.pdf.x0) * (nb.pdf.y1 - nb.pdf.y0);
      if (areaNew > 0 && inter / areaNew >= 0.9) return false;
    }
    return true;
  });
}

/**
 * Search all pages of a document for patterns.
 * Returns boxes to add (deduped), and a summary for the UI.
 */
export async function searchAcrossPages(
  fileKey: string,
  doc: { numPages: number },
  extractText: (pageNum: number) => Promise<PageText>,
  presets: PresetType[],
  customKeyword?: string,
  caseInsensitive = false,
  existingBoxes: RedactionBox[] = [],
): Promise<{ boxes: RedactionBox[]; summary: { total: number; pages: number; skipped: number } }> {
  const allMatches: MatchSpan[] = [];

  for (let pageNum = 1; pageNum <= doc.numPages; pageNum++) {
    const pageText = await extractText(pageNum);

    for (const preset of presets) {
      if (preset === 'custom') continue; // handled separately
      const { regex, reason } = PRESET_PATTERNS[preset];
      const matches = findMatchesInPage(pageNum, pageText, regex, reason);
      allMatches.push(...matches);
    }

    if (customKeyword) {
      const escaped = customKeyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const flags = caseInsensitive ? 'gi' : 'g';
      const regex = new RegExp(escaped, flags);
      const matches = findMatchesInPage(pageNum, pageText, regex, customKeyword);
      allMatches.push(...matches);
    }
  }

  const uniq = dedupeBoxes(allMatches, existingBoxes, fileKey);

  const boxes: RedactionBox[] = uniq.map((m) => ({
    id: crypto.randomUUID(),
    fileKey,
    pdf: { x0: m.pdf.x0, y0: m.pdf.y0, x1: m.pdf.x1, y1: m.pdf.y1 },
    pageRect: { x: m.pdf.x0, y: m.pdf.y0, width: m.pdf.x1 - m.pdf.x0, height: m.pdf.y1 - m.pdf.y0 },
    pageNum: m.pageNum,
    reason: m.reason,
    burnLabel: false,
    matchedText: m.matchedText,
  }));

  const pages = new Set(uniq.map((m) => m.pageNum)).size;

  return {
    boxes,
    summary: { total: allMatches.length, pages, skipped: allMatches.length - uniq.length },
  };
}

/**
 * Convenience wrapper for the Search & Redact UI.
 * Takes already-extracted page texts and returns boxes + count.
 */
export async function searchAndCreateBoxes(
  pages: Awaited<ReturnType<typeof import('./pdfDoc').extractText>>[],
  fileKey: string,
  pattern: RegExp,
  reason: string,
): Promise<{ boxes: RedactionBox[]; count: number }> {
  const allMatches: MatchSpan[] = [];

  for (let i = 0; i < pages.length; i++) {
    const pageNum = i + 1;
    const matches = findMatchesInPage(pageNum, pages[i], pattern, reason);
    allMatches.push(...matches);
  }

  // No existing boxes to dedupe against at this level (UI handles that)
  const boxes: RedactionBox[] = allMatches.map((m) => ({
    id: crypto.randomUUID(),
    fileKey,
    pdf: { x0: m.pdf.x0, y0: m.pdf.y0, x1: m.pdf.x1, y1: m.pdf.y1 },
    pageRect: { x: m.pdf.x0, y: m.pdf.y0, width: m.pdf.x1 - m.pdf.x0, height: m.pdf.y1 - m.pdf.y0 },
    pageNum: m.pageNum,
    reason,
    burnLabel: false,
    matchedText: m.matchedText,
  }));

  return { boxes, count: boxes.length };
}

export { PRESET_PATTERNS };
export type { PatternDef };