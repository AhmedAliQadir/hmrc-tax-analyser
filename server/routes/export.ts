import { Router } from "express";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { getSession } from "../store";
import { isValidUUID } from "../lib/validation";

export const exportRouter = Router();

/** Escape CSV fields to prevent formula injection in Excel */
function escapeCsv(field: string): string {
  // Prefix formula-trigger characters with a single quote
  if (/^[=+\-@\t\r]/.test(field)) {
    field = "'" + field;
  }
  // Quote fields containing commas, quotes, or newlines
  if (/[,"\n]/.test(field)) {
    return '"' + field.replace(/"/g, '""') + '"';
  }
  return field;
}

exportRouter.post("/export", async (req, res) => {
  try {
    const { sessionId, format } = req.body;

    if (!isValidUUID(sessionId)) {
      res.status(400).json({ error: "Valid session ID required" });
      return;
    }

    if (format !== "pdf" && format !== "csv") {
      res.status(400).json({ error: "Format must be 'pdf' or 'csv'" });
      return;
    }

    const session = getSession(sessionId);
    if (!session) {
      res.status(404).json({ error: "Session not found. Please re-upload your files." });
      return;
    }

    if (format === "csv") {
      const csvLines = [
        "Date,Employer,Gross Pay,Income Tax,National Insurance",
        ...session.records.map(
          (r) =>
            `${escapeCsv(r.date)},${escapeCsv(r.employer)},${r.grossPay.toFixed(2)},${r.incomeTax.toFixed(2)},${r.nationalInsurance.toFixed(2)}`
        ),
      ];

      res.setHeader("Content-Type", "text/csv");
      res.setHeader("Content-Disposition", 'attachment; filename="tax_records.csv"');
      res.send(csvLines.join("\n"));
      return;
    }

    // PDF report
    const pdfDoc = await PDFDocument.create();
    const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

    let page = pdfDoc.addPage([595, 842]); // A4
    let y = 790;

    const drawText = (text: string, x: number, size: number, bold = false) => {
      if (y < 50) {
        page = pdfDoc.addPage([595, 842]);
        y = 790;
      }
      page.drawText(text, {
        x,
        y,
        size,
        font: bold ? fontBold : font,
        color: rgb(0, 0, 0),
      });
    };

    // Title
    drawText("HMRC Tax Analysis Report", 50, 20, true);
    y -= 35;

    drawText(`Generated: ${new Date().toLocaleDateString("en-GB")}`, 50, 10);
    y -= 30;

    // Tax year summaries
    for (const calc of session.calculations) {
      if (y < 200) {
        page = pdfDoc.addPage([595, 842]);
        y = 790;
      }

      drawText(`Tax Year ${calc.taxYear}`, 50, 14, true);
      y -= 22;

      const lines = [
        `Total Gross Pay: \u00a3${calc.totalGrossPay.toFixed(2)}`,
        `Personal Allowance: \u00a3${calc.personalAllowance.toFixed(2)}`,
        `Taxable Income: \u00a3${calc.taxableIncome.toFixed(2)}`,
        `Expected Income Tax: \u00a3${calc.expectedTax.toFixed(2)}`,
        `Actual Income Tax Paid: \u00a3${calc.actualTaxPaid.toFixed(2)}`,
        `Tax Difference: \u00a3${calc.difference.toFixed(2)} (${calc.difference > 0 ? "Overpaid - Refund Owed" : calc.difference < 0 ? "Underpaid" : "Exact"})`,
        `Expected NI: \u00a3${calc.expectedNI.toFixed(2)}`,
        `Actual NI Paid: \u00a3${calc.actualNIPaid.toFixed(2)}`,
        `NI Difference: \u00a3${calc.niDifference.toFixed(2)} (${calc.niDifference > 0 ? "Overpaid" : calc.niDifference < 0 ? "Underpaid" : "Exact"})`,
      ];

      for (const line of lines) {
        drawText(line, 70, 10);
        y -= 16;
      }
      y -= 15;
    }

    // Overall totals
    const totalRefund = session.calculations.reduce((s, c) => s + c.difference, 0);
    y -= 10;
    drawText("Overall Summary", 50, 14, true);
    y -= 22;
    drawText(
      `Total Tax Difference: \u00a3${totalRefund.toFixed(2)} (${totalRefund > 0 ? "Refund Owed" : totalRefund < 0 ? "Underpaid" : "Balanced"})`,
      70,
      11,
      true
    );
    y -= 25;

    // Records table header
    if (session.records.length > 0) {
      if (y < 100) {
        page = pdfDoc.addPage([595, 842]);
        y = 790;
      }

      drawText("Payment Records", 50, 14, true);
      y -= 22;
      drawText("Date", 50, 9, true);
      drawText("Employer", 130, 9, true);
      drawText("Gross Pay", 310, 9, true);
      drawText("Income Tax", 400, 9, true);
      drawText("NI", 490, 9, true);
      y -= 14;

      for (const r of session.records) {
        if (y < 40) {
          page = pdfDoc.addPage([595, 842]);
          y = 790;
        }
        drawText(r.date, 50, 8);
        drawText(r.employer.substring(0, 30), 130, 8);
        drawText(`\u00a3${r.grossPay.toFixed(2)}`, 310, 8);
        drawText(`\u00a3${r.incomeTax.toFixed(2)}`, 400, 8);
        drawText(`\u00a3${r.nationalInsurance.toFixed(2)}`, 490, 8);
        y -= 13;
      }
    }

    const pdfBytes = await pdfDoc.save();

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", 'attachment; filename="tax_report.pdf"');
    res.send(Buffer.from(pdfBytes));
  } catch (err: any) {
    console.error("Export error:", err.message);
    res.status(500).json({ error: "Export failed" });
  }
});
