const API_BASE = "/api";

async function parseResponse<T>(res: Response, fallbackError: string): Promise<T> {
  if (!res.ok) {
    const text = await res.text();
    try {
      const err = JSON.parse(text);
      throw new Error(err.error || fallbackError);
    } catch (e) {
      if (e instanceof SyntaxError) throw new Error(fallbackError);
      throw e;
    }
  }
  return res.json();
}

export interface PaymentRecord {
  date: string;
  employer: string;
  grossPay: number;
  incomeTax: number;
  nationalInsurance: number;
}

export interface TaxYearSummary {
  taxYear: string;
  totalGrossPay: number;
  totalIncomeTax: number;
  totalNationalInsurance: number;
  records: PaymentRecord[];
}

export interface TaxCalculationResult {
  taxYear: string;
  totalGrossPay: number;
  personalAllowance: number;
  taxableIncome: number;
  expectedTax: number;
  actualTaxPaid: number;
  difference: number;
  expectedNI: number;
  actualNIPaid: number;
  niDifference: number;
}

export interface UploadResult {
  sessionId: string;
  files: { name: string; type: string; size: number }[];
}

export interface ExtractResult {
  records: PaymentRecord[];
  taxYears: TaxYearSummary[];
  totalRecords: number;
}

export interface CalculateResult {
  calculations: TaxCalculationResult[];
  totalRefund: number;
  totalNIRefund: number;
}

export async function uploadFiles(files: File[]): Promise<UploadResult> {
  const formData = new FormData();
  for (const file of files) {
    formData.append("files", file);
  }

  const res = await fetch(`${API_BASE}/upload`, {
    method: "POST",
    body: formData,
  });

  return parseResponse<UploadResult>(res, "Upload failed");
}

export async function extractData(
  sessionId: string
): Promise<ExtractResult> {
  const res = await fetch(`${API_BASE}/extract`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sessionId }),
  });

  return parseResponse<ExtractResult>(res, "Extraction failed");
}

export async function calculateTax(
  sessionId: string
): Promise<CalculateResult> {
  const res = await fetch(`${API_BASE}/calculate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sessionId }),
  });

  return parseResponse<CalculateResult>(res, "Calculation failed");
}

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export async function sendChatMessage(
  sessionId: string,
  message: string,
  history: ChatMessage[]
): Promise<{ response: string }> {
  const res = await fetch(`${API_BASE}/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sessionId, message, history }),
  });

  return parseResponse<{ response: string }>(res, "Chat failed");
}

export async function exportReport(
  sessionId: string,
  format: "pdf" | "csv"
): Promise<Blob> {
  const res = await fetch(`${API_BASE}/export`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sessionId, format }),
  });

  if (!res.ok) {
    const text = await res.text();
    try {
      const err = JSON.parse(text);
      throw new Error(err.error || "Export failed");
    } catch (e) {
      if (e instanceof SyntaxError) throw new Error("Export failed");
      throw e;
    }
  }
  return res.blob();
}
