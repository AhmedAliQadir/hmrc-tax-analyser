export interface PaymentRecord {
  date: string;
  employer: string;
  grossPay: number;
  incomeTax: number;
  nationalInsurance: number;
}

export interface TaxYearSummary {
  taxYear: string; // e.g. "2023-24"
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
  difference: number; // positive = refund owed, negative = underpaid
  expectedNI: number;
  actualNIPaid: number;
  niDifference: number;
}

export interface UploadedFile {
  originalName: string;
  mimeType: string;
  buffer: Buffer;
}

export interface SessionData {
  id: string;
  files: UploadedFile[];
  records: PaymentRecord[];
  taxYears: TaxYearSummary[];
  calculations: TaxCalculationResult[];
  createdAt: number;
}
