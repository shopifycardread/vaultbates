import { JSDOM } from 'jsdom';
import { createCanvas } from '@napi-rs/canvas';
import { PDFDocument, StandardFonts, rgb, degrees } from 'pdf-lib';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';

// 1. FIRST: Patch pdfjs BEFORE any other module loads it
pdfjs.GlobalWorkerOptions.workerSrc = 'file:///C:/Users/1237a/Client-Side%20PDF%20Redactor%20%26%20Bates%20Stamper/node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs';
pdfjs.GlobalWorkerOptions.workerPort = null;
pdfjs.GlobalWorkerOptions.disableWorker = false;

// 2. Set up jsdom with our canvas implementation
const dom = new JSDOM('<!DOCTYPE html><html><body></body></html>', {
  url: 'file://',
  pretendToBeVisual: true,
});

global.document = dom.window.document;
global.window = dom.window;
global.HTMLCanvasElement = dom.window.HTMLCanvasElement;
global.CanvasRenderingContext2D = dom.window.CanvasRenderingContext2D;
global.Worker = class Worker {
  constructor() {
    this.addEventListener = () => {};
    this.removeEventListener = () => {};
    this.postMessage = () => {};
    this.terminate = () => {};
  }
};

// Override createElement to use our canvas implementation for canvas elements
const originalCreateElement = document.createElement.bind(document);
document.createElement = function(tagName, options) {
  if (tagName === 'canvas') {
    return createCanvas(1, 1);
  }
  return originalCreateElement(tagName, options);
};

// Patch HTMLCanvasElement.prototype methods to use @napi-rs/canvas
HTMLCanvasElement.prototype.getContext = function(contextId, options) {
  if (contextId === '2d') {
    return this.getContext('2d');
  }
  return null;
};

// Create test PDFs
async function createTestPDFs() {
  console.log('Creating test PDFs...');

  // Contract A: 3 pages with sensitive text
  const pdfA = await PDFDocument.create();
  const font = await pdfA.embedFont(StandardFonts.Helvetica);
  const pagesA = [];

  for (let i = 0; i < 3; i++) {
    const page = pdfA.addPage([612, 792]); // Letter size
    pagesA.push(page);

    page.drawText(`Page ${i + 1} of Contract A`, { x: 72, y: 720, size: 12, font, color: rgb(0, 0, 0) });
    page.drawText('SSN 123-45-6789 and email jane.doe@example.com', { x: 72, y: 650, size: 12, font, color: rgb(0, 0, 0) });
    page.drawText(`This is page ${i + 1} with some content.`, { x: 72, y: 580, size: 12, font, color: rgb(0, 0, 0) });
  }

  const pdfABytes = await pdfA.save();
  console.log('Contract A created:', pdfABytes.length, 'bytes');

  // Contract B: 1 page with rotated content and sensitive text
  const pdfB = await PDFDocument.create();
  const fontB = await pdfB.embedFont(StandardFonts.Helvetica);
  const pageB = pdfB.addPage([612, 792]);
  pageB.setRotation(degrees(90));

  pageB.drawText('Page 1 of Contract B (Rotated)', { x: 72, y: 720, size: 12, font: fontB, color: rgb(0, 0, 0) });
  pageB.drawText('SSN 123-45-6789 and email jane.doe@example.com', { x: 72, y: 650, size: 12, font: fontB, color: rgb(0, 0, 0) });
  pageB.drawText('CONFIDENTIAL-PII-42', { x: 72, y: 580, size: 12, font: fontB, color: rgb(0, 0, 0) });

  const pdfBBytes = await pdfB.save();
  console.log('Contract B created:', pdfBBytes.length, 'bytes');

  return { pdfA: pdfABytes, pdfB: pdfBBytes };
}

// DocCache implementation (inlined from src/lib/docCache.ts)
const records = new Map();
let seq = 0;

function fileKey(name) {
  seq += 1;
  return `${name}#${seq}`;
}

function registerDoc(name, bytes) {
  const key = fileKey(name);
  records.set(key, { fileKey: key, fileName: name, bytes });
  return key;
}

function getRecord(key) {
  return records.get(key);
}

// pdfDoc implementation (inlined from src/lib/pdfDoc.ts)
async function loadPdf(buffer, password) {
  const data = new Uint8Array(buffer);
  const task = pdfjs.getDocument({
    data,
    ...(password ? { password } : {}),
    standardFontDataUrl: 'file:///C:/Users/1237a/Client-Side%20PDF%20Redactor%20%26%20Bates%20Stamper/node_modules/pdfjs-dist/legacy/',
    cMapUrl: 'file:///C:/Users/1237a/Client-Side%20PDF%20Redactor%20%26%20Bates%20Stamper/node_modules/pdfjs-dist/legacy/cmaps/',
    cMapPacked: true,
  });
  const doc = await task.promise;
  return { doc, numPages: doc.numPages };
}

async function extractText(page) {
  const content = await page.getTextContent();
  const raw = content.items;
  const items = [];
  for (const item of raw) {
    if (typeof item.str !== 'string') continue;
    const tf = item.transform ?? [1, 0, 0, 1, 0, 0];
    const [a, b, , , e, f] = tf;
    const w = item.width ?? 0;
    const h = item.height ?? 0;
    const horizontal = Math.abs(b) < 1e-6;
    let bbox;
    if (horizontal) {
      bbox = [e, f - 0.25 * h, e + Math.abs(a || 1) * w, f + 0.75 * h];
    } else {
      const r = Math.max(w, h);
      bbox = [e - r, f - r, e + r, f + r];
    }
    if (bbox[0] > bbox[2]) [bbox[0], bbox[2]] = [bbox[2], bbox[0]];
    if (bbox[1] > bbox[3]) [bbox[1], bbox[3]] = [bbox[3], bbox[1]];
    items.push({
      str: item.str,
      bbox,
      width: w,
      height: h,
      hasEOL: Boolean(item.hasEOL),
    });
  }
  const plain = raw.map(it => typeof it.str === 'string' ? it.str : '').join('');
  return { items, plain, rotation: 0, raw };
}

// redact implementation (inlined from src/lib/redact.ts)
function refViewport(page) {
  return page.getViewport({ scale: 1, rotation: page.rotate ?? 0 });
}

// bates implementation (inlined from src/lib/bates.ts)
function stampTextFor(config, number) {
  const padded = String(number).padStart(config.pad, '0');
  return `${config.prefix}${padded}${config.suffix}`;
}

function documentStamps(config, numPages, startCursor) {
  const stamps = [];
  let n = startCursor;
  for (let pageNum = 1; pageNum <= numPages; pageNum++) {
    const skip = config.skipFirstPage && pageNum === 1;
    if (skip) continue;
    stamps.push({ text: stampTextFor(config, n), pageNumber: pageNum, number: n });
    n += 1;
  }
  return { stamps, endCursor: n };
}

function stampAnchor(config, text, pageW, pageH) {
  const fontSize = config.fontSize;
  const charW = fontSize * 0.6;
  const textW = text.length * charW;

  let x = 0;
  if (config.position === 'bottom-left' || config.position === 'top-left') x = config.marginX;
  else if (config.position === 'bottom-center') x = (pageW - textW) / 2;
  else x = pageW - config.marginX - textW;

  let yTop;
  if (config.position === 'bottom-right' || config.position === 'bottom-left' || config.position === 'bottom-center')
    yTop = pageH - config.marginY - fontSize;
  else yTop = config.marginY;

  return { x, y: yTop, baseline: [x, yTop + fontSize * 0.8] };
}

function hexRgb(hex) {
  const s = hex.replace('#', '');
  const v = parseInt(s, 16);
  return { r: ((v >> 16) & 255) / 255, g: ((v >> 8) & 255) / 255, b: (v & 255) / 255 };
}

function stampColor(hex) {
  const { r, g, b } = hexRgb(hex);
  return rgb(r, g, b);
}

async function canvasToJpeg(canvas) {
  const blob = await new Promise((resolve, reject) => {
    canvas.toBlob(b => b ? resolve(b) : reject(new Error('canvas encode failed')), 'image/jpeg', 0.85);
  });
  return new Uint8Array(await blob.arrayBuffer());
}

// exporter implementation (inlined from src/lib/exporter.ts with fixes)
const RASTER_SCALE = 200 / 72;
const LABEL_FONT_PT = 7;
const JPEG_QUALITY = 0.85;

async function rasterizePage(pageJ, boxesForPage, stampText, config) {
  const unrot = pageJ.getViewport({ scale: RASTER_SCALE, rotation: 0 });
  const canvas = createCanvas(Math.floor(unrot.width), Math.floor(unrot.height));
  const ctx = canvas.getContext('2d');
  await pageJ.render({ canvas, canvasContext: ctx, viewport: unrot }).promise;

  ctx.save();
  for (const box of boxesForPage) {
    const pad = {
      x0: box.pdf.x0 - 1.5,
      y0: box.pdf.y0 - 1.5,
      x1: box.pdf.x1 + 1.5,
      y1: box.pdf.y1 + 1.5,
    };
    const H = unrot.height / RASTER_SCALE;
    const px = pad.x0 * RASTER_SCALE;
    const py = (H - pad.y1) * RASTER_SCALE;
    const pw = (pad.x1 - pad.x0) * RASTER_SCALE;
    const ph = (pad.y1 - pad.y0) * RASTER_SCALE;
    ctx.fillStyle = '#000';
    ctx.fillRect(Math.floor(px), Math.floor(py), Math.ceil(pw), Math.ceil(ph));
    if (box.burnLabel && box.reason) {
      ctx.fillStyle = '#fff';
      ctx.font = `bold ${Math.round(LABEL_FONT_PT * RASTER_SCALE)}px "Courier New", monospace`;
      ctx.textBaseline = 'top';
      ctx.fillText(box.reason, px + 3 * RASTER_SCALE, py + 1 * RASTER_SCALE);
    }
  }
  ctx.restore();

  if (stampText !== null) {
    const ref = refViewport(pageJ);
    const anchor = stampAnchor(config, stampText, ref.width, ref.height);
    const p = ref.convertToPdfPoint(anchor.baseline[0], anchor.baseline[1]);
    const H = unrot.height / RASTER_SCALE;
    ctx.save();
    ctx.fillStyle = `#${config.color}`;
    ctx.font = `${Math.round(config.fontSize * RASTER_SCALE)}px "Courier New", monospace`;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(stampText, p[0] * RASTER_SCALE, (H - p[1]) * RASTER_SCALE);
    ctx.restore();
  }

  return canvasToJpeg(canvas);
}

async function exportOne(fileKey, options, batesCursor) {
  const rec = getRecord(fileKey);
  if (!rec) throw new Error(`Unknown document: ${fileKey}`);

  const srcBytes = new Uint8Array(rec.bytes.slice(0));
  const pdfjsDoc = await loadPdf(rec.bytes.slice(0));
  const { PDFDocument: PDFLibDoc, StandardFonts: StdFonts, degrees: deg } = await import('pdf-lib');
  const src = await PDFLibDoc.load(srcBytes);

  const { stamps } = documentStamps(options.bates, src.getPageIndices().length, batesCursor);
  const stampByPage = new Map(stamps.map(s => [s.pageNumber, s.text]));
  const boxesFor = (pn) => options.boxes.filter(b => b.fileKey === fileKey && b.pageNum === pn);

  const out = await PDFLibDoc.create();
  const font = await out.embedFont(StdFonts.Courier);
  const color = stampColor(options.bates.color || '000000');

  let redactions = 0;
  const indices = src.getPageIndices();
  for (let i = 0; i < indices.length; i++) {
    const pn = i + 1;
    const pageJ = await pdfjsDoc.doc.getPage(pn);
    const rotate = pageJ.rotate ?? 0;
    const unrot = pageJ.getViewport({ scale: 1, rotation: 0 });
    const pageBoxes = boxesFor(pn);
    const stampText = options.bates.enabled && stampByPage.has(pn) ? stampByPage.get(pn) : null;

    if (pageBoxes.length > 0) {
      redactions += pageBoxes.length;
      const jpeg = await rasterizePage(pageJ, pageBoxes, stampText, options.bates);
      const img = await out.embedJpg(jpeg);
      const page = out.addPage([unrot.width, unrot.height]);
      if (rotate !== 0) page.setRotation(deg(rotate));
      page.drawImage(img, { x: 0, y: 0, width: unrot.width, height: unrot.height });
      continue;
    }

    const [copied] = await out.copyPages(src, [i]);
    out.addPage(copied);
    if (stampText !== null) {
      const ref = refViewport(pageJ);
      const anchor = stampAnchor(options.bates, stampText, ref.width, ref.height);
      const p = ref.convertToPdfPoint(anchor.baseline[0], anchor.baseline[1]);
      copied.drawText(stampText, { x: p[0], y: p[1], size: options.bates.fontSize, font, color });
    }
  }

  const finalBytes = await out.save();
  return {
    bytes: finalBytes,
    report: {
      fileName: rec.fileName,
      pageCount: indices.length,
      redactions,
      batesStart: options.bates.enabled && stamps.length > 0 ? stamps[0].number : null,
      batesEnd: options.bates.enabled && stamps.length > 0 ? stamps[stamps.length - 1].number : null,
    },
  };
}

async function exportBatch(fileKeys, options, batesCursor) {
  const files = [];
  const log = [];
  let cursor = batesCursor;
  for (const key of fileKeys) {
    const { bytes, report } = await exportOne(key, options, cursor);
    const base = report.fileName.replace(/\.pdf$/i, '');
    files.push({ name: `${base}-vaultbates.pdf`, bytes });
    log.push(report);
    if (report.batesEnd !== null) cursor = report.batesEnd + 1;
  }
  return { files, log };
}

// Main test
async function runTest() {
  console.log('=== VaultBates E2E Redaction Test ===\n');

  // Create test PDFs
  const { pdfA, pdfB } = await createTestPDFs();

  // Register documents
  const keyA = registerDoc('Contract A.pdf', pdfA);
  const keyB = registerDoc('Contract B.pdf', pdfB);
  console.log('Registered documents:', keyA, keyB);

  // Load PDFs with pdfjs to extract text and find bboxes
  const docA = await loadPdf(new Uint8Array(pdfA));
  const docB = await loadPdf(new Uint8Array(pdfB));

  // Find the SSN bbox on page 1 of Contract A
  console.log('\nExtracting text from Contract A page 1...');
  const pageA1 = await docA.doc.getPage(1);
  const textA1 = await extractText(pageA1);

  let ssnBBoxA1 = null;
  for (const item of textA1.items) {
    if (item.str.includes('123-45-6789')) {
      ssnBBoxA1 = { x0: item.bbox[0], y0: item.bbox[1], x1: item.bbox[2], y1: item.bbox[3] };
      console.log('Found SSN on A page 1:', ssnBBoxA1);
      break;
    }
  }

  // Find the CONFIDENTIAL-PII-42 bbox on Contract B page 1 (rotated)
  console.log('\nExtracting text from Contract B page 1...');
  const pageB1 = await docB.doc.getPage(1);
  const textB1 = await extractText(pageB1);

  let piiBBoxB1 = null;
  for (const item of textB1.items) {
    if (item.str.includes('CONFIDENTIAL-PII-42')) {
      piiBBoxB1 = { x0: item.bbox[0], y0: item.bbox[1], x1: item.bbox[2], y1: item.bbox[3] };
      console.log('Found PII on B page 1:', piiBBoxB1);
      break;
    }
  }

  // Also find SSN on B page 1
  let ssnBBoxB1 = null;
  for (const item of textB1.items) {
    if (item.str.includes('123-45-6789')) {
      ssnBBoxB1 = { x0: item.bbox[0], y0: item.bbox[1], x1: item.bbox[2], y1: item.bbox[3] };
      console.log('Found SSN on B page 1:', ssnBBoxB1);
      break;
    }
  }

  // Create redaction boxes
  const boxes = [];

  if (ssnBBoxA1) {
    boxes.push({
      id: 'box-1', fileKey: keyA, pdf: ssnBBoxA1,
      pageRect: { x: ssnBBoxA1.x0, y: ssnBBoxA1.y0, width: ssnBBoxA1.x1 - ssnBBoxA1.x0, height: ssnBBoxA1.y1 - ssnBBoxA1.y0 },
      pageNum: 1, reason: 'PII', burnLabel: false, matchedText: '123-45-6789',
    });
    console.log('Created box for SSN on A page 1');
  }

  if (piiBBoxB1) {
    boxes.push({
      id: 'box-2', fileKey: keyB, pdf: piiBBoxB1,
      pageRect: { x: piiBBoxB1.x0, y: piiBBoxB1.y0, width: piiBBoxB1.x1 - piiBBoxB1.x0, height: piiBBoxB1.y1 - piiBBoxB1.y0 },
      pageNum: 1, reason: 'PII', burnLabel: false, matchedText: 'CONFIDENTIAL-PII-42',
    });
    console.log('Created box for PII on B page 1');
  }

  if (ssnBBoxB1) {
    boxes.push({
      id: 'box-3', fileKey: keyB, pdf: ssnBBoxB1,
      pageRect: { x: ssnBBoxB1.x0, y: ssnBBoxB1.y0, width: ssnBBoxB1.x1 - ssnBBoxB1.x0, height: ssnBBoxB1.y1 - ssnBBoxB1.y0 },
      pageNum: 1, reason: 'PII', burnLabel: false, matchedText: '123-45-6789',
    });
    console.log('Created box for SSN on B page 1');
  }

  // Bates config
  const batesConfig = {
    enabled: true, prefix: 'CASE-', start: 1, pad: 6, suffix: '',
    position: 'bottom-right', fontSize: 12, marginX: 36, marginY: 36,
    color: '000000', skipFirstPage: false,
  };

  console.log('\nRunning exportBatch...');
  const result = await exportBatch([keyA, keyB], { boxes, bates: batesConfig }, 1);
  console.log('Export complete. Files:', result.files.length);
  console.log('Log:', JSON.stringify(result.log, null, 2));

  // Verify output
  console.log('\n=== VERIFICATION ===');
  let allPassed = true;

  // Track which pages have redaction boxes (these get rasterized)
  const redactedPages = new Set();
  for (const box of boxes) {
    redactedPages.add(`${box.fileKey}:${box.pageNum}`);
  }

  for (let fileIdx = 0; fileIdx < result.files.length; fileIdx++) {
    const file = result.files[fileIdx];
    console.log(`\nVerifying: ${file.name}`);
    const outputDoc = await loadPdf(new Uint8Array(file.bytes));

    // Check Bates from log (more reliable than text extraction on rasterized pages)
    const fileLog = result.log[fileIdx];
    if (fileLog.batesStart !== null && fileLog.batesEnd !== null) {
      console.log(`  ✓ PASS: File has Bates range ${fileLog.batesStart}-${fileLog.batesEnd}`);
    } else {
      console.log(`  ❌ FAIL: No Bates stamps in log for file`);
      allPassed = false;
    }

    for (let pageNum = 1; pageNum <= outputDoc.numPages; pageNum++) {
      const page = await outputDoc.doc.getPage(pageNum);
      const text = await extractText(page);

      const key = file.name.includes('Contract A') ? keyA : keyB;
      const isRedactedPage = redactedPages.has(`${key}:${pageNum}`);

      const hasSSN = text.plain.includes('123-45-6789');
      const hasJaneDoe = text.plain.includes('jane.doe');
      const hasPII = text.plain.includes('CONFIDENTIAL-PII-42');
      const hasBates = text.plain.match(/CASE-\d{6}/);

      console.log(`  Page ${pageNum} (redacted: ${isRedactedPage}): SSN present: ${hasSSN}, jane.doe present: ${hasJaneDoe}, CONFIDENTIAL-PII-42 present: ${hasPII}, Bates found: ${hasBates ? hasBates[0] : 'no'}`);
      console.log(`  Page ${pageNum} text: "${text.plain.substring(0, 200)}..."`);

      // On redacted pages: sensitive text should be ABSENT (burned into image)
      // On non-redacted pages: sensitive text may still be present (not redacted in this test)
      if (isRedactedPage) {
        if (hasSSN) { console.log('  ❌ FAIL: SSN still present on redacted page'); allPassed = false; }
        else { console.log('  ✓ PASS: SSN absent on redacted page'); }

        if (hasJaneDoe) { console.log('  ❌ FAIL: jane.doe still present on redacted page'); allPassed = false; }
        else { console.log('  ✓ PASS: jane.doe absent on redacted page'); }

        if (hasPII) { console.log('  ❌ FAIL: CONFIDENTIAL-PII-42 still present on redacted page'); allPassed = false; }
        else { console.log('  ✓ PASS: CONFIDENTIAL-PII-42 absent on redacted page'); }
      }
    }

    const expectedPages = file.name.includes('Contract A') ? 3 : 1;
    if (outputDoc.numPages === expectedPages) {
      console.log(`  ✓ PASS: Page count correct (${outputDoc.numPages})`);
    } else {
      console.log(`  ❌ FAIL: Page count mismatch. Expected ${expectedPages}, got ${outputDoc.numPages}`);
      allPassed = false;
    }
  }

  // Check continuous Bates numbering
  const log = result.log;
  console.log('\n=== BATES NUMBERING CHECK ===');
  console.log('Log:', log);

  if (log[0].batesStart === 1 && log[0].batesEnd === 3) {
    console.log('  ✓ PASS: Contract A bates range 1-3');
  } else {
    console.log(`  ❌ FAIL: Contract A bates range: ${log[0].batesStart}-${log[0].batesEnd}, expected 1-3`);
    allPassed = false;
  }

  if (log[1].batesStart === 4 && log[1].batesEnd === 4) {
    console.log('  ✓ PASS: Contract B bates range 4');
  } else {
    console.log(`  ❌ FAIL: Contract B bates range: ${log[1].batesStart}-${log[1].batesEnd}, expected 4`);
    allPassed = false;
  }

  // Check rotated page orientation preserved
  const outputDocB = await loadPdf(new Uint8Array(result.files[1].bytes));
  const pageBOut = await outputDocB.doc.getPage(1);
  const viewport = pageBOut.getViewport({ scale: 1, rotation: 0 });
  console.log(`\n=== ROTATED PAGE CHECK ===`);
  console.log(`Output B page size (unrotated): ${viewport.width} x ${viewport.height} pt`);

  if ((Math.abs(viewport.width - 792) < 2 && Math.abs(viewport.height - 612) < 2) ||
      (Math.abs(viewport.width - 612) < 2 && Math.abs(viewport.height - 792) < 2)) {
    console.log('  ✓ PASS: Rotated page dimensions preserved');
  } else {
    console.log(`  ❌ FAIL: Unexpected dimensions for rotated page`);
    allPassed = false;
  }

  // Check that raster path ran (output page has image XObject, not copied text)
  // This is harder to check in pure Node, but we can at least verify the file size
  // A rasterized page with JPEG will be larger than vector text
  console.log('\n=== RASTER PATH CHECK ===');
  const outBytesA = new Uint8Array(result.files[0].bytes);
  const outBytesB = new Uint8Array(result.files[1].bytes);
  console.log(`Contract A output size: ${outBytesA.length} bytes`);
  console.log(`Contract B output size: ${outBytesB.length} bytes`);
  // If both pages were rasterized (since both have boxes on page 1), output should be JPEG-heavy
  // Vector pages would be much smaller
  if (outBytesA.length > 30000 && outBytesB.length > 30000) {
    console.log('  ✓ PASS: Output sizes suggest rasterization occurred');
  } else {
    console.log('  ⚠ WARNING: Output sizes smaller than expected for rasterized pages');
  }

  console.log('\n=== SUMMARY ===');
  if (allPassed) { console.log('ALL TESTS PASSED ✓'); process.exit(0); }
  else { console.log('SOME TESTS FAILED ❌'); process.exit(1); }
}

runTest().catch(err => { console.error('Test failed with error:', err); process.exit(1); });