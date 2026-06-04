import { Router } from "express";
import Anthropic from "@anthropic-ai/sdk";
import pdfParse from "pdf-parse";
import * as XLSX from "xlsx";
import { parse as csvParse } from "csv-parse/sync";
import { getSession } from "../store";
import { groupRecordsByTaxYear } from "../lib/taxCalculator";
import { isValidUUID, sanitizeError, sanitizeForPrompt } from "../lib/validation";
import type { PaymentRecord, UploadedFile } from "../types";

export const extractRouter = Router();

const EXTRACTION_PROMPT = `You are extracting payment data from an HMRC tax document (payslip, P60, P45, or "Your payments" page).

Extract EVERY payment record you can find. For each record, return:
- date: the payment date in YYYY-MM-DD format
- employer: the employer/payer name
- grossPay: gross pay amount as a number (no £ sign)
- incomeTax: income tax deducted as a number
- nationalInsurance: national insurance deducted as a number

Return ONLY a JSON array of objects. No explanation, no markdown fencing. Example:
[{"date":"2023-06-30","employer":"Acme Ltd","grossPay":2500.00,"incomeTax":298.40,"nationalInsurance":201.48}]

If a field is unclear or missing, use 0 for numbers and "Unknown" for employer. Always try to parse dates into YYYY-MM-DD format.`;

// Flexible column matching for CSV/Excel headers
const COLUMN_MAPS: Record<string, string[]> = {
  date: ["date", "payment date", "pay date", "period", "tax period", "period end"],
  employer: ["employer", "company", "payer", "organisation", "organization", "employer name"],
  grossPay: ["gross pay", "gross", "total pay", "gross payment", "earnings", "total earnings"],
  incomeTax: ["income tax", "tax", "paye", "tax deducted", "tax paid"],
  nationalInsurance: [
    "national insurance",
    "ni",
    "nic",
    "ni contributions",
    "employee ni",
    "ni deducted",
  ],
};

function matchColumn(header: string): string | null {
  const normalized = header.toLowerCase().trim();
  for (const [field, aliases] of Object.entries(COLUMN_MAPS)) {
    if (aliases.some((alias) => normalized === alias || normalized.includes(alias))) {
      return field;
    }
  }
  return null;
}

function parseNumber(val: any): number {
  if (typeof val === "number") return val;
  if (!val) return 0;
  const cleaned = String(val).replace(/[£$,\s]/g, "");
  const num = parseFloat(cleaned);
  return isNaN(num) ? 0 : num;
}

function parseTabularData(rows: Record<string, any>[]): PaymentRecord[] {
  if (rows.length === 0) return [];

  // Map headers to our fields
  const headers = Object.keys(rows[0]);
  const fieldMap: Record<string, string> = {};
  for (const header of headers) {
    const field = matchColumn(header);
    if (field) {
      fieldMap[header] = field;
    }
  }

  return rows
    .map((row) => {
      const record: any = {
        date: "",
        employer: "Unknown",
        grossPay: 0,
        incomeTax: 0,
        nationalInsurance: 0,
      };

      for (const [header, field] of Object.entries(fieldMap)) {
        if (field === "date") {
          record.date = String(row[header] || "");
        } else if (field === "employer") {
          record.employer = String(row[header] || "Unknown");
        } else {
          record[field] = parseNumber(row[header]);
        }
      }

      return record as PaymentRecord;
    })
    .filter((r) => r.date || r.grossPay > 0);
}

async function extractFromImage(
  file: UploadedFile,
  client: Anthropic
): Promise<PaymentRecord[]> {
  const base64 = file.buffer.toString("base64");
  const mediaType = file.mimeType === "image/heic" || file.mimeType === "image/heif"
    ? "image/jpeg" as const // Claude handles HEIC as JPEG
    : file.mimeType as "image/jpeg" | "image/png" | "image/gif" | "image/webp";

  const message = await client.messages.create({
    model: "claude-sonnet-4-20250514",
    max_tokens: 8192,
    messages: [
      {
        role: "user",
        content: [
          {
            type: "image",
            source: { type: "base64", media_type: mediaType, data: base64 },
          },
          {
            type: "text",
            text: "Extract all payment records from this HMRC document image.",
          },
        ],
      },
    ],
    system: EXTRACTION_PROMPT,
  });

  return parseClaudeResponse(message);
}

async function extractFromPdf(
  file: UploadedFile,
  client: Anthropic
): Promise<PaymentRecord[]> {
  // Try text extraction first (cheaper)
  let text = "";
  try {
    const data = await pdfParse(file.buffer);
    text = data.text.trim();
  } catch {
    // PDF might be image-based
  }

  if (text.length > 50) {
    // Text-based PDF — send text to Claude
    const message = await client.messages.create({
      model: "claude-sonnet-4-20250514",
      max_tokens: 8192,
      messages: [
        {
          role: "user",
          content: `Extract all payment records from this HMRC document:\n\n${sanitizeForPrompt(text)}`,
        },
      ],
      system: EXTRACTION_PROMPT,
    });
    return parseClaudeResponse(message);
  } else {
    // Image-based PDF — send as document to Claude Vision
    const base64 = file.buffer.toString("base64");
    const message = await client.messages.create({
      model: "claude-sonnet-4-20250514",
      max_tokens: 8192,
      messages: [
        {
          role: "user",
          content: [
            {
              type: "document",
              source: { type: "base64", media_type: "application/pdf", data: base64 },
            },
            {
              type: "text",
              text: "Extract all payment records from this HMRC document.",
            },
          ],
        },
      ],
      system: EXTRACTION_PROMPT,
    });
    return parseClaudeResponse(message);
  }
}

function extractFromCsv(file: UploadedFile): PaymentRecord[] {
  const content = file.buffer.toString("utf-8");
  const rows = csvParse(content, {
    columns: true,
    skip_empty_lines: true,
    trim: true,
    bom: true,
  });
  return parseTabularData(rows);
}

function extractFromExcel(file: UploadedFile): PaymentRecord[] {
  const workbook = XLSX.read(file.buffer, { type: "buffer", cellDates: true });
  const sheetName = workbook.SheetNames[0];
  const sheet = workbook.Sheets[sheetName];
  const rows = XLSX.utils.sheet_to_json<Record<string, any>>(sheet);
  return parseTabularData(rows);
}

function parseClaudeResponse(message: Anthropic.Message): PaymentRecord[] {
  const responseText = message.content[0].type === "text" ? message.content[0].text : "";

  let records: PaymentRecord[];
  try {
    records = JSON.parse(responseText);
  } catch {
    const match = responseText.match(/\[[\s\S]*\]/);
    if (match) {
      records = JSON.parse(match[0]);
    } else {
      throw new Error("Claude did not return valid JSON");
    }
  }

  // Normalize records
  return records.map((r) => ({
    date: String(r.date || ""),
    employer: String(r.employer || "Unknown"),
    grossPay: parseNumber(r.grossPay),
    incomeTax: parseNumber(r.incomeTax),
    nationalInsurance: parseNumber(r.nationalInsurance),
  }));
}

extractRouter.post("/extract", async (req, res) => {
  try {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    const { sessionId } = req.body;

    if (!isValidUUID(sessionId)) {
      res.status(400).json({ error: "Valid session ID required" });
      return;
    }

    const session = getSession(sessionId);
    if (!session) {
      res.status(404).json({ error: "Session not found. Please re-upload your files." });
      return;
    }

    const client = apiKey ? new Anthropic({ apiKey }) : null;
    const allRecords: PaymentRecord[] = [];

    for (const file of session.files) {
      const ext = file.originalName.toLowerCase().split(".").pop();
      let records: PaymentRecord[];

      if (ext === "csv" || file.mimeType === "text/csv") {
        records = extractFromCsv(file);
      } else if (
        ext === "xlsx" ||
        ext === "xls" ||
        file.mimeType.includes("spreadsheet") ||
        file.mimeType.includes("excel")
      ) {
        records = extractFromExcel(file);
      } else if (file.mimeType === "application/pdf" || ext === "pdf") {
        if (!client) {
          res.status(401).json({ error: "Claude API key required for PDF extraction" });
          return;
        }
        records = await extractFromPdf(file, client);
      } else {
        // Image files
        if (!client) {
          res.status(401).json({ error: "Claude API key required for image extraction" });
          return;
        }
        records = await extractFromImage(file, client);
      }

      allRecords.push(...records);
    }

    session.records = allRecords;
    const taxYears = groupRecordsByTaxYear(allRecords);
    session.taxYears = taxYears;

    res.json({
      records: allRecords,
      taxYears,
      totalRecords: allRecords.length,
    });
  } catch (err: any) {
    console.error("Extract error:", err.message);
    const status = err.status === 401 ? 401 : 500;
    res.status(status).json({ error: sanitizeError(err) });
  }
});
