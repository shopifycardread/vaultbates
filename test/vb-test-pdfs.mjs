import { PDFDocument, StandardFonts } from 'pdf-lib';
import { writeFileSync } from 'node:fs';

async function make(numPages, out) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (let i = 0; i < numPages; i++) {
    const page = doc.addPage([612, 792]);
    page.drawText(`Confidential — Test page ${i + 1} of ${numPages}`, {
      x: 40,
      y: 740,
      size: 14,
      font,
    });
  }
  writeFileSync(out, await doc.save());
  console.log(out, numPages, 'pages');
}

await make(6, 'C:/Users/1237a/vb-test/vb-6page.pdf');
await make(3, 'C:/Users/1237a/vb-test/vb-3page.pdf');
