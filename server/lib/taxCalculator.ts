import type { PaymentRecord, TaxYearSummary, TaxCalculationResult } from "../types";
import { determineTaxYear, getRates } from "./taxRates";

export function groupRecordsByTaxYear(records: PaymentRecord[]): TaxYearSummary[] {
  const groups = new Map<string, PaymentRecord[]>();

  for (const record of records) {
    const taxYear = determineTaxYear(record.date);
    if (!groups.has(taxYear)) {
      groups.set(taxYear, []);
    }
    groups.get(taxYear)!.push(record);
  }

  const summaries: TaxYearSummary[] = [];
  for (const [taxYear, recs] of groups) {
    summaries.push({
      taxYear,
      totalGrossPay: recs.reduce((sum, r) => sum + r.grossPay, 0),
      totalIncomeTax: recs.reduce((sum, r) => sum + r.incomeTax, 0),
      totalNationalInsurance: recs.reduce((sum, r) => sum + r.nationalInsurance, 0),
      records: recs.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()),
    });
  }

  return summaries.sort((a, b) => a.taxYear.localeCompare(b.taxYear));
}

export function calculateTax(summary: TaxYearSummary): TaxCalculationResult {
  const rates = getRates(summary.taxYear);

  // Fallback to most recent rates if year not found
  const r = rates || getRates("2025-26")!;

  const totalGross = summary.totalGrossPay;
  const personalAllowance = r.personalAllowance;

  // Taper personal allowance for income over £100k
  let effectivePA = personalAllowance;
  if (totalGross > 100000) {
    effectivePA = Math.max(0, personalAllowance - (totalGross - 100000) / 2);
  }

  const taxableIncome = Math.max(0, totalGross - effectivePA);

  // Income tax calculation
  let expectedTax = 0;
  if (taxableIncome > 0) {
    const basicBand = Math.min(taxableIncome, r.basicRateLimit - r.personalAllowance);
    expectedTax += basicBand * r.basicRate;

    if (taxableIncome > r.basicRateLimit - r.personalAllowance) {
      const higherBand = Math.min(
        taxableIncome - (r.basicRateLimit - r.personalAllowance),
        r.higherRateLimit - r.basicRateLimit
      );
      expectedTax += higherBand * r.higherRate;

      if (taxableIncome > r.higherRateLimit - effectivePA) {
        const additionalBand = taxableIncome - (r.higherRateLimit - effectivePA);
        expectedTax += additionalBand * r.additionalRate;
      }
    }
  }

  // NI calculation
  let expectedNI = 0;
  if (totalGross > r.niPrimaryThreshold) {
    const niBasicBand = Math.min(totalGross, r.niUpperEarningsLimit) - r.niPrimaryThreshold;
    expectedNI += niBasicBand * r.niMainRate;

    if (totalGross > r.niUpperEarningsLimit) {
      expectedNI += (totalGross - r.niUpperEarningsLimit) * r.niUpperRate;
    }
  }

  // Round to 2 decimal places
  expectedTax = Math.round(expectedTax * 100) / 100;
  expectedNI = Math.round(expectedNI * 100) / 100;

  const actualTaxPaid = Math.round(summary.totalIncomeTax * 100) / 100;
  const actualNIPaid = Math.round(summary.totalNationalInsurance * 100) / 100;

  return {
    taxYear: summary.taxYear,
    totalGrossPay: Math.round(totalGross * 100) / 100,
    personalAllowance: effectivePA,
    taxableIncome: Math.round(taxableIncome * 100) / 100,
    expectedTax,
    actualTaxPaid,
    difference: Math.round((actualTaxPaid - expectedTax) * 100) / 100,
    expectedNI,
    actualNIPaid,
    niDifference: Math.round((actualNIPaid - expectedNI) * 100) / 100,
  };
}

export function calculateAllTaxYears(records: PaymentRecord[]): {
  taxYears: TaxYearSummary[];
  calculations: TaxCalculationResult[];
} {
  const taxYears = groupRecordsByTaxYear(records);
  const calculations = taxYears.map((summary) => calculateTax(summary));
  return { taxYears, calculations };
}
