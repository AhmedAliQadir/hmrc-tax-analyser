import { useState, useCallback } from "react";
import FileUploader from "./components/FileUploader";
import TaxSummary from "./components/TaxSummary";
import DataTable from "./components/DataTable";
import ChatPanel from "./components/ChatPanel";
import ExportButton from "./components/ExportButton";
import {
  uploadFiles,
  extractData,
  calculateTax,
  type PaymentRecord,
  type TaxYearSummary,
  type TaxCalculationResult,
} from "./lib/api";

type Step = "upload" | "processing" | "dashboard";

export default function App() {
  const [step, setStep] = useState<Step>("upload");
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState("");

  const [sessionId, setSessionId] = useState("");
  const [fileNames, setFileNames] = useState<string[]>([]);
  const [records, setRecords] = useState<PaymentRecord[]>([]);
  const [taxYears, setTaxYears] = useState<TaxYearSummary[]>([]);
  const [calculations, setCalculations] = useState<TaxCalculationResult[]>([]);
  const [totalRefund, setTotalRefund] = useState(0);
  const [totalNIRefund, setTotalNIRefund] = useState(0);

  const handleUpload = useCallback(async (files: File[]) => {
    setError(null);
    setStep("processing");

    try {
      // Step 1: Upload
      setStatusMessage("Uploading files...");
      const uploadResult = await uploadFiles(files);
      setSessionId(uploadResult.sessionId);
      setFileNames(uploadResult.files.map((f) => f.name));

      // Step 2: Extract
      setStatusMessage("Extracting data with AI...");
      const extractResult = await extractData(uploadResult.sessionId);
      setRecords(extractResult.records);
      setTaxYears(extractResult.taxYears);

      if (extractResult.records.length === 0) {
        setError("No payment records found in the uploaded files. Try different files or check the format.");
        setStep("upload");
        return;
      }

      // Step 3: Calculate
      setStatusMessage("Calculating tax...");
      const calcResult = await calculateTax(uploadResult.sessionId);
      setCalculations(calcResult.calculations);
      setTotalRefund(calcResult.totalRefund);
      setTotalNIRefund(calcResult.totalNIRefund);

      setStep("dashboard");
    } catch (err: any) {
      setError(err.message);
      setStep("upload");
    }
  }, []);

  const handleReset = () => {
    setStep("upload");
    setSessionId("");
    setFileNames([]);
    setRecords([]);
    setTaxYears([]);
    setCalculations([]);
    setTotalRefund(0);
    setTotalNIRefund(0);
    setError(null);
    setStatusMessage("");
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 px-6 py-3">
        <div className="max-w-7xl mx-auto">
          <h1 className="text-xl font-bold text-gray-900">
            HMRC Tax Analyser
          </h1>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-6">
        {error && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
            {error}
            <button
              onClick={() => setError(null)}
              className="ml-2 text-red-500 hover:text-red-700 font-medium"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Step 1: Upload */}
        {step === "upload" && (
          <FileUploader
            onUpload={handleUpload}
            isLoading={false}
          />
        )}

        {/* Step 2: Processing */}
        {step === "processing" && (
          <div className="flex flex-col items-center justify-center py-20">
            <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mb-4" />
            <p className="text-lg font-medium text-gray-700">{statusMessage}</p>
            <p className="text-sm text-gray-500 mt-1">This may take a moment...</p>
          </div>
        )}

        {/* Step 3: Dashboard */}
        {step === "dashboard" && (
          <>
            {/* Toolbar */}
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-3">
                <span className="text-sm text-gray-600">
                  {fileNames.join(", ")}
                </span>
                <span className="text-sm text-gray-400">
                  {records.length} records extracted
                </span>
              </div>
              <div className="flex items-center gap-2">
                <ExportButton sessionId={sessionId} />
                <button
                  onClick={handleReset}
                  className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-100 transition-colors text-sm"
                >
                  New Analysis
                </button>
              </div>
            </div>

            {/* Two-column layout */}
            <div className="flex gap-6">
              {/* Left: Tax summary + Data table */}
              <div className="flex-1 min-w-0 space-y-6">
                <TaxSummary
                  calculations={calculations}
                  totalRefund={totalRefund}
                  totalNIRefund={totalNIRefund}
                />
                <DataTable records={records} taxYears={taxYears} />
              </div>

              {/* Right: Chat panel */}
              <div className="w-96 shrink-0 sticky top-6 self-start h-[calc(100vh-140px)]">
                <ChatPanel sessionId={sessionId} />
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
