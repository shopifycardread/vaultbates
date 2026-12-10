import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

/**
 * Generate a sample legal PDF for the "Try with Sample Legal PDF" feature.
 * Creates a 6-page mock contract containing SSNs, emails, phones, and other PII.
 * Returns an ArrayBuffer ready for the normal upload pipeline.
 */
export async function generateSampleLegalPdf(): Promise<ArrayBuffer> {
  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const pageSize: [number, number] = [612, 792]; // Letter size
  const margin = 50;

  function addPage() {
    return pdfDoc.addPage(pageSize);
  }

  function drawText(page: any, text: string, x: number, y: number, size = 12, isBold = false) {
    page.drawText(text, {
      x,
      y,
      size,
      font: isBold ? boldFont : font,
      color: rgb(0, 0, 0),
    });
  }

  // Page 1: Cover letter
  const page1 = addPage();
  let y = 720;
  drawText(page1, 'CONFIDENTIAL LEGAL PRODUCTION', margin, y, 28, true);
  y -= 60;
  drawText(page1, 'Case: Smith v. Jones, No. 24-CV-12345', margin, y, 16);
  y -= 30;
  drawText(page1, 'Production Date: January 15, 2025', margin, y, 16);
  y -= 30;
  drawText(page1, 'Custodian: John A. Smith', margin, y, 16);
  y -= 50;
  drawText(page1, 'SSN: 123-45-6789', margin, y, 16);
  y -= 30;
  drawText(page1, 'Email: john.smith@company.com', margin, y, 16);
  y -= 30;
  drawText(page1, 'Phone: (555) 123-4567', margin, y, 16);

  // Page 2: Employment Agreement
  const page2 = addPage();
  y = 720;
  drawText(page2, 'EMPLOYMENT AGREEMENT', margin, y, 24, true);
  y -= 50;
  drawText(page2, 'Employee: Jane Doe', margin, y, 16);
  y -= 40;
  drawText(page2, 'SSN: 987-65-4321', margin, y, 16);
  y -= 30;
  drawText(page2, 'Email: jane.doe@email.com', margin, y, 16);
  y -= 30;
  drawText(page2, 'Phone: 555-987-6543', margin, y, 16);
  y -= 30;
  drawText(page2, 'Address: 123 Main St, Anytown, ST 12345', margin, y, 16);
  y -= 30;
  drawText(page2, 'Salary: $125,000.00 per annum', margin, y, 16);

  // Page 3: Bank Statement
  const page3 = addPage();
  y = 720;
  drawText(page3, 'BANK STATEMENT — Q4 2024', margin, y, 24, true);
  y -= 50;
  drawText(page3, 'Account Holder: Robert Johnson', margin, y, 16);
  y -= 40;
  drawText(page3, 'SSN: 456-78-9012', margin, y, 16);
  y -= 30;
  drawText(page3, 'Email: r.johnson@finance.net', margin, y, 16);
  y -= 30;
  drawText(page3, 'Phone: +1-555-456-7890', margin, y, 16);
  y -= 30;
  drawText(page3, 'Account: ****5678', margin, y, 16);
  y -= 30;
  drawText(page3, 'Balance: $847,291.53', margin, y, 16);

  // Page 4: Medical Records
  const page4 = addPage();
  y = 720;
  drawText(page4, 'MEDICAL RECORDS — CONFIDENTIAL', margin, y, 24, true);
  y -= 50;
  drawText(page4, 'Patient: Maria Garcia', margin, y, 16);
  y -= 40;
  drawText(page4, 'SSN: 111-22-3333', margin, y, 16);
  y -= 30;
  drawText(page4, 'Email: m.garcia@health.org', margin, y, 16);
  y -= 30;
  drawText(page4, 'Phone: (555) 777-8888', margin, y, 16);
  y -= 30;
  drawText(page4, 'DOB: 03/15/1978', margin, y, 16);
  y -= 30;
  drawText(page4, 'Diagnosis: Hypertension (I10)', margin, y, 16);

  // Page 5: Tax Return
  const page5 = addPage();
  y = 720;
  drawText(page5, 'FORM 1040 — INDIVIDUAL TAX RETURN 2024', margin, y, 24, true);
  y -= 50;
  drawText(page5, 'Taxpayer: James Wilson', margin, y, 16);
  y -= 40;
  drawText(page5, 'SSN: 555-66-7777', margin, y, 16);
  y -= 30;
  drawText(page5, 'Email: j.wilson@cpa-firm.com', margin, y, 16);
  y -= 30;
  drawText(page5, 'Phone: 555.444.3333', margin, y, 16);
  y -= 30;
  drawText(page5, 'AGI: $234,567.00', margin, y, 16);

  // Page 6: Settlement Agreement
  const page6 = addPage();
  y = 720;
  drawText(page6, 'SETTLEMENT AGREEMENT AND RELEASE', margin, y, 24, true);
  y -= 50;
  drawText(page6, 'Plaintiff: Sarah Thompson', margin, y, 16);
  y -= 30;
  drawText(page6, 'Defendant: Acme Corporation', margin, y, 16);
  y -= 40;
  drawText(page6, 'SSN: 888-99-0000', margin, y, 16);
  y -= 30;
  drawText(page6, 'Email: s.thompson@lawfirm.com', margin, y, 16);
  y -= 30;
  drawText(page6, 'Phone: (800) 555-0199', margin, y, 16);
  y -= 30;
  drawText(page6, 'Settlement Amount: $500,000.00', margin, y, 16);

  const pdfBytes = await pdfDoc.save();
  // Convert Uint8Array to ArrayBuffer
  return pdfBytes.buffer.slice(pdfBytes.byteOffset, pdfBytes.byteOffset + pdfBytes.byteLength) as ArrayBuffer;
}