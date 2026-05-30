import type { TaxCalculationResult } from "../lib/api";

interface Props {
  calculations: TaxCalculationResult[];
  totalRefund: number;
  totalNIRefund: number;
}

function formatCurrency(amount: number): string {
  return `\u00a3${Math.abs(amount).toFixed(2)}`;
}

export default function TaxSummary({
  calculations,
  totalRefund,
  totalNIRefund,
}: Props) {
  const totalOverall = totalRefund + totalNIRefund;

  return (
    <div className="space-y-4">
      {/* Overall banner */}
      <div
        className={`rounded-xl p-5 ${
          totalOverall > 0
            ? "bg-green-50 border border-green-200"
            : totalOverall < 0
              ? "bg-red-50 border border-red-200"
              : "bg-gray-50 border border-gray-200"
        }`}
      >
        <h2 className="text-sm font-medium text-gray-600 mb-1">
          Overall Tax Position
        </h2>
        <p
          className={`text-3xl font-bold ${
            totalOverall > 0
              ? "text-green-700"
              : totalOverall < 0
                ? "text-red-700"
                : "text-gray-700"
          }`}
        >
          {totalOverall > 0
            ? `${formatCurrency(totalOverall)} refund owed`
            : totalOverall < 0
              ? `${formatCurrency(totalOverall)} underpaid`
              : "Balanced"}
        </p>
        <div className="mt-2 flex gap-6 text-sm text-gray-600">
          <span>
            Income Tax:{" "}
            <span className={totalRefund > 0 ? "text-green-700 font-medium" : "text-red-700 font-medium"}>
              {totalRefund > 0 ? "+" : "-"}{formatCurrency(totalRefund)}
            </span>
          </span>
          <span>
            NI:{" "}
            <span className={totalNIRefund > 0 ? "text-green-700 font-medium" : "text-red-700 font-medium"}>
              {totalNIRefund > 0 ? "+" : "-"}{formatCurrency(totalNIRefund)}
            </span>
          </span>
        </div>
      </div>

      {/* Per-year cards */}
      {calculations.map((calc) => (
        <div
          key={calc.taxYear}
          className="bg-white border border-gray-200 rounded-xl p-5"
        >
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-lg font-semibold text-gray-800">
              Tax Year {calc.taxYear}
            </h3>
            <span
              className={`px-3 py-1 rounded-full text-sm font-medium ${
                calc.difference > 0
                  ? "bg-green-100 text-green-700"
                  : calc.difference < 0
                    ? "bg-red-100 text-red-700"
                    : "bg-gray-100 text-gray-700"
              }`}
            >
              {calc.difference > 0
                ? `+${formatCurrency(calc.difference)} refund`
                : calc.difference < 0
                  ? `-${formatCurrency(calc.difference)} underpaid`
                  : "Balanced"}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-x-8 gap-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-500">Total Income</span>
              <span className="font-medium">{formatCurrency(calc.totalGrossPay)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Personal Allowance</span>
              <span className="font-medium">{formatCurrency(calc.personalAllowance)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Taxable Income</span>
              <span className="font-medium">{formatCurrency(calc.taxableIncome)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Expected Tax</span>
              <span className="font-medium">{formatCurrency(calc.expectedTax)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Actual Tax Paid</span>
              <span className="font-medium">{formatCurrency(calc.actualTaxPaid)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Tax Difference</span>
              <span
                className={`font-medium ${
                  calc.difference > 0
                    ? "text-green-600"
                    : calc.difference < 0
                      ? "text-red-600"
                      : ""
                }`}
              >
                {calc.difference > 0 ? "+" : calc.difference < 0 ? "-" : ""}
                {formatCurrency(calc.difference)}
              </span>
            </div>

            <div className="col-span-2 border-t border-gray-100 mt-1 pt-2"></div>

            <div className="flex justify-between">
              <span className="text-gray-500">Expected NI</span>
              <span className="font-medium">{formatCurrency(calc.expectedNI)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Actual NI Paid</span>
              <span className="font-medium">{formatCurrency(calc.actualNIPaid)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">NI Difference</span>
              <span
                className={`font-medium ${
                  calc.niDifference > 0
                    ? "text-green-600"
                    : calc.niDifference < 0
                      ? "text-red-600"
                      : ""
                }`}
              >
                {calc.niDifference > 0 ? "+" : calc.niDifference < 0 ? "-" : ""}
                {formatCurrency(calc.niDifference)}
              </span>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
