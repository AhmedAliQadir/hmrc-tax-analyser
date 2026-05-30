import { useState } from "react";
import { exportReport } from "../lib/api";

interface Props {
  sessionId: string;
}

export default function ExportButton({ sessionId }: Props) {
  const [exporting, setExporting] = useState(false);

  const download = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExport = async (format: "pdf" | "csv") => {
    setExporting(true);
    try {
      const blob = await exportReport(sessionId, format);
      download(blob, format === "pdf" ? "tax_report.pdf" : "tax_records.csv");
    } catch (err: any) {
      alert("Export failed: " + err.message);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="flex items-center gap-2">
      <button
        onClick={() => handleExport("pdf")}
        disabled={exporting}
        className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 transition-colors text-sm"
      >
        Export PDF Report
      </button>
      <button
        onClick={() => handleExport("csv")}
        disabled={exporting}
        className="px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 disabled:opacity-50 transition-colors text-sm"
      >
        Export CSV
      </button>
    </div>
  );
}
