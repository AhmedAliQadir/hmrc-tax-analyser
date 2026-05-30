interface TaxYearRates {
  personalAllowance: number;
  basicRateLimit: number; // upper bound of basic rate band (total income)
  basicRate: number;
  higherRate: number;
  higherRateLimit: number;
  additionalRate: number;
  niPrimaryThreshold: number; // annual
  niUpperEarningsLimit: number; // annual
  niMainRate: number;
  niUpperRate: number;
}

// Official HMRC rates
const RATES: Record<string, TaxYearRates> = {
  "2021-22": {
    personalAllowance: 12570,
    basicRateLimit: 50270,
    basicRate: 0.20,
    higherRate: 0.40,
    higherRateLimit: 150000,
    additionalRate: 0.45,
    niPrimaryThreshold: 9568,
    niUpperEarningsLimit: 50270,
    niMainRate: 0.12,
    niUpperRate: 0.02,
  },
  "2022-23": {
    personalAllowance: 12570,
    basicRateLimit: 50270,
    basicRate: 0.20,
    higherRate: 0.40,
    higherRateLimit: 150000,
    additionalRate: 0.45,
    niPrimaryThreshold: 12570, // raised mid-year, using final threshold
    niUpperEarningsLimit: 50270,
    niMainRate: 0.1325, // blended rate (13.25% Apr-Oct, 12% Nov-Mar)
    niUpperRate: 0.0225,
  },
  "2023-24": {
    personalAllowance: 12570,
    basicRateLimit: 50270,
    basicRate: 0.20,
    higherRate: 0.40,
    higherRateLimit: 125140,
    additionalRate: 0.45,
    niPrimaryThreshold: 12570,
    niUpperEarningsLimit: 50270,
    niMainRate: 0.12,
    niUpperRate: 0.02,
  },
  "2024-25": {
    personalAllowance: 12570,
    basicRateLimit: 50270,
    basicRate: 0.20,
    higherRate: 0.40,
    higherRateLimit: 125140,
    additionalRate: 0.45,
    niPrimaryThreshold: 12570,
    niUpperEarningsLimit: 50270,
    niMainRate: 0.08,
    niUpperRate: 0.02,
  },
  "2025-26": {
    personalAllowance: 12570,
    basicRateLimit: 50270,
    basicRate: 0.20,
    higherRate: 0.40,
    higherRateLimit: 125140,
    additionalRate: 0.45,
    niPrimaryThreshold: 12570,
    niUpperEarningsLimit: 50270,
    niMainRate: 0.08,
    niUpperRate: 0.02,
  },
};

export function getRates(taxYear: string): TaxYearRates | undefined {
  return RATES[taxYear];
}

export function getSupportedYears(): string[] {
  return Object.keys(RATES);
}

/**
 * Determines the UK tax year for a given date string.
 * UK tax year runs 6 April to 5 April.
 * Returns e.g. "2023-24" for dates between 6 Apr 2023 and 5 Apr 2024.
 */
export function determineTaxYear(dateStr: string): string {
  const date = new Date(dateStr);
  if (isNaN(date.getTime())) {
    throw new Error(`Invalid date: ${dateStr}`);
  }

  const year = date.getFullYear();
  const month = date.getMonth(); // 0-indexed
  const day = date.getDate();

  // Tax year starts 6 April
  // If before 6 April, it belongs to previous year's tax year
  if (month < 3 || (month === 3 && day < 6)) {
    // Jan-Mar or 1-5 April → tax year starts previous year
    const startYear = year - 1;
    return `${startYear}-${String(year).slice(2)}`;
  } else {
    // 6 April onwards → tax year starts this year
    const endYear = year + 1;
    return `${year}-${String(endYear).slice(2)}`;
  }
}
