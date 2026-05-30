import { useState, useMemo } from "react";
import type { PaymentRecord, TaxYearSummary } from "../lib/api";

interface Props {
  records: PaymentRecord[];
  taxYears: TaxYearSummary[];
}

type SortField = "date" | "employer" | "grossPay" | "incomeTax" | "nationalInsurance";
type SortDir = "asc" | "desc";

function formatCurrency(amount: number): string {
  return `\u00a3${amount.toFixed(2)}`;
}

export default function DataTable({ records, taxYears }: Props) {
  const [filterYear, setFilterYear] = useState<string>("all");
  const [sortField, setSortField] = useState<SortField>("date");
  const [sortDir, setSortDir] = useState<SortDir>("asc");

  const filteredRecords = useMemo(() => {
    let filtered = records;
    if (filterYear !== "all") {
      const yearRecords = taxYears.find((ty) => ty.taxYear === filterYear);
      if (yearRecords) {
        filtered = yearRecords.records;
      }
    }

    return [...filtered].sort((a, b) => {
      let cmp = 0;
      if (sortField === "date") {
        cmp = new Date(a.date).getTime() - new Date(b.date).getTime();
      } else if (sortField === "employer") {
        cmp = a.employer.localeCompare(b.employer);
      } else {
        cmp = a[sortField] - b[sortField];
      }
      return sortDir === "asc" ? cmp : -cmp;
    });
  }, [records, taxYears, filterYear, sortField, sortDir]);

  const totals = useMemo(() => {
    return filteredRecords.reduce(
      (acc, r) => ({
        grossPay: acc.grossPay + r.grossPay,
        incomeTax: acc.incomeTax + r.incomeTax,
        nationalInsurance: acc.nationalInsurance + r.nationalInsurance,
      }),
      { grossPay: 0, incomeTax: 0, nationalInsurance: 0 }
    );
  }, [filteredRecords]);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDir("asc");
    }
  };

  const sortIcon = (field: SortField) => {
    if (sortField !== field) return "";
    return sortDir === "asc" ? " ↑" : " ↓";
  };

  return (
    <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
      <div className="px-4 py-3 border-b border-gray-200 flex items-center justify-between">
        <h3 className="font-semibold text-gray-800">Payment Records</h3>
        <select
          value={filterYear}
          onChange={(e) => setFilterYear(e.target.value)}
          className="text-sm border border-gray-300 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="all">All Tax Years</option>
          {taxYears.map((ty) => (
            <option key={ty.taxYear} value={ty.taxYear}>
              {ty.taxYear}
            </option>
          ))}
        </select>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-gray-50 text-left">
              <th
                onClick={() => handleSort("date")}
                className="px-4 py-2 font-medium text-gray-600 cursor-pointer hover:text-gray-900"
              >
                Date{sortIcon("date")}
              </th>
              <th
                onClick={() => handleSort("employer")}
                className="px-4 py-2 font-medium text-gray-600 cursor-pointer hover:text-gray-900"
              >
                Employer{sortIcon("employer")}
              </th>
              <th
                onClick={() => handleSort("grossPay")}
                className="px-4 py-2 font-medium text-gray-600 cursor-pointer hover:text-gray-900 text-right"
              >
                Gross Pay{sortIcon("grossPay")}
              </th>
              <th
                onClick={() => handleSort("incomeTax")}
                className="px-4 py-2 font-medium text-gray-600 cursor-pointer hover:text-gray-900 text-right"
              >
                Income Tax{sortIcon("incomeTax")}
              </th>
              <th
                onClick={() => handleSort("nationalInsurance")}
                className="px-4 py-2 font-medium text-gray-600 cursor-pointer hover:text-gray-900 text-right"
              >
                NI{sortIcon("nationalInsurance")}
              </th>
            </tr>
          </thead>
          <tbody>
            {filteredRecords.map((record, i) => (
              <tr key={i} className="border-t border-gray-100 hover:bg-gray-50">
                <td className="px-4 py-2 text-gray-800">{record.date}</td>
                <td className="px-4 py-2 text-gray-800">{record.employer}</td>
                <td className="px-4 py-2 text-gray-800 text-right">
                  {formatCurrency(record.grossPay)}
                </td>
                <td className="px-4 py-2 text-gray-800 text-right">
                  {formatCurrency(record.incomeTax)}
                </td>
                <td className="px-4 py-2 text-gray-800 text-right">
                  {formatCurrency(record.nationalInsurance)}
                </td>
              </tr>
            ))}
            {/* Totals row */}
            <tr className="border-t-2 border-gray-300 bg-gray-50 font-medium">
              <td className="px-4 py-2 text-gray-800">Total</td>
              <td className="px-4 py-2 text-gray-500">
                {filteredRecords.length} records
              </td>
              <td className="px-4 py-2 text-gray-800 text-right">
                {formatCurrency(totals.grossPay)}
              </td>
              <td className="px-4 py-2 text-gray-800 text-right">
                {formatCurrency(totals.incomeTax)}
              </td>
              <td className="px-4 py-2 text-gray-800 text-right">
                {formatCurrency(totals.nationalInsurance)}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
