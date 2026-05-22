import React, { useState, useRef } from "react";
import { DatasetChoice, SalesRecord } from "../types";
import { getDemoDatasets } from "../utils/forecaster";
import { Upload, FileCode, CheckCircle, AlertTriangle, HelpCircle } from "lucide-react";

interface DatasetSelectorProps {
  onSelected: (name: string, records: SalesRecord[], genre: string) => void;
  selectedId: string;
}

export default function DatasetSelector({ onSelected, selectedId }: DatasetSelectorProps) {
  const demos = getDemoDatasets();
  const [dragActive, setDragActive] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<{ status: "idle" | "success" | "error"; msg: string }>({
    status: "idle",
    msg: "",
  });
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSelectDemo = (demo: DatasetChoice) => {
    setUploadStatus({ status: "idle", msg: "" });
    onSelected(demo.name, demo.records, demo.genre);
  };

  const handleCsvTextParse = (text: string, filename: string) => {
    try {
      const rows = text.split(/\r?\n/).map(row => row.trim()).filter(row => row.length > 0);
      if (rows.length < 2) {
        throw new Error("CSV file must contain a header row and at least 5 datalines.");
      }

      // Detect separator: comma, semicolon, or tab
      const firstRow = rows[0];
      let sep = ",";
      if (firstRow.includes(";")) sep = ";";
      else if (firstRow.includes("\t")) sep = "\t";

      const headers = firstRow.split(sep).map(h => h.trim().toLowerCase());

      // Attempt header matching
      // Dates: 'ds', 'date', 'day', 'time', 'period', 'timestamp'
      // Sales: 'y', 'sales', 'revenue', 'value', 'amount', 'turnover'
      const dateHeaders = ["ds", "date", "day", "time", "period", "timestamp"];
      const valHeaders = ["y", "sales", "revenue", "value", "amount", "turnover"];

      let dateIdx = headers.findIndex(h => dateHeaders.includes(h));
      let valIdx = headers.findIndex(h => valHeaders.includes(h));

      // Fallbacks if custom headers don't match standard keywords
      if (dateIdx === -1) {
        dateIdx = headers.findIndex(h => h.includes("date") || h.includes("time"));
      }
      if (valIdx === -1) {
        valIdx = headers.findIndex(h => h.includes("sale") || h.includes("rev") || h.includes("amount") || h.includes("y"));
      }

      // Ultimate Fallbacks: col 0 = date, col 1 = value
      if (dateIdx === -1) dateIdx = 0;
      if (valIdx === -1) valIdx = headers.length > 1 ? 1 : 0;

      if (dateIdx === valIdx) {
        throw new Error("Could not distinguish between Date and Sales columns. Please ensure your file has separate header labels.");
      }

      const records: SalesRecord[] = [];
      for (let i = 1; i < rows.length; i++) {
        const cols = rows[i].split(sep).map(c => c.trim());
        if (cols.length <= Math.max(dateIdx, valIdx)) continue;

        const rawDate = cols[dateIdx];
        const rawSales = cols[valIdx];

        // Validate date string
        const parsedTime = Date.parse(rawDate);
        const parsedSales = parseFloat(rawSales.replace(/[\$,]/g, "")); // remove potential dollar/comma characters

        if (isNaN(parsedTime) || isNaN(parsedSales)) {
          // Skip invalid rows gracefully
          continue;
        }

        const dateFormatted = new Date(parsedTime).toISOString().split("T")[0];
        records.push({
          date: dateFormatted,
          sales: Math.max(0, parsedSales),
        });
      }

      if (records.length < 5) {
        throw new Error("Unable to extract valid records. Ensure values are numeric and dates are in standard formats (e.g. YYYY-MM-DD).");
      }

      // Sort chronological
      records.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

      setUploadStatus({
        status: "success",
        msg: `Successfully imported ${records.length} records from "${filename}"! Historical fit calculated automatically.`,
      });

      // Notify parent
      onSelected(filename.replace(/\.[^/.]+$/, ""), records, "Uploaded Custom Business CSV");
    } catch (err: any) {
      setUploadStatus({
        status: "error",
        msg: err.message || "Parsing failed. Please verify column formatting.",
      });
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      handleCsvTextParse(text, file.name);
    };
    reader.readAsText(file);
  };

  // Drag and Drop handlers
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      const reader = new FileReader();
      reader.onload = (event) => {
        const text = event.target?.result as string;
        handleCsvTextParse(text, file.name);
      };
      reader.readAsText(file);
    }
  };

  const triggerFileInput = () => {
    fileInputRef.current?.click();
  };

  const isDemoSelected = (id: string) => {
    const matched = demos.find(d => d.id === id);
    return matched && selectedId === matched.name;
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 id="dataset-selector-title" className="text-sm font-semibold tracking-wide text-gray-400 uppercase">
          1. Choose Time Series Dataset
        </h2>
        <p className="mt-1 text-xs text-gray-500">
          Load high-fidelity prebuilt historical trend templates or drag your own custom CSV to predict.
        </p>
      </div>

      {/* Grid of Preloaded Demos */}
      <div className="grid gap-3 sm:grid-cols-2">
        {demos.map((d) => {
          const active = isDemoSelected(d.id);
          return (
            <button
              key={d.id}
              id={`demo-btn-${d.id}`}
              onClick={() => handleSelectDemo(d)}
              className={`p-3.5 text-left rounded-xl border transition-all duration-200 cursor-pointer ${
                active
                  ? "border-emerald-500/40 bg-gradient-to-br from-emerald-500/10 to-emerald-600/5 ring-1 ring-emerald-500/20"
                  : "border-[#27272a] bg-[#18181b] hover:border-gray-700 hover:bg-[#111114]"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-gray-900 border border-[#27272a] text-[#a1a1aa]">
                  {d.genre}
                </span>
                <span className="text-[10px] font-mono text-gray-500">
                  {d.records.length} dates ({d.durationYears} yrs)
                </span>
              </div>
              <h3 className="mt-2 text-sm font-medium text-gray-200">{d.name}</h3>
              <p className="mt-1.5 text-xs text-gray-400 leading-relaxed line-clamp-2">
                {d.description}
              </p>
            </button>
          );
        })}
      </div>

      {/* Drag & Drop Upload Zone */}
      <div
        id="csv-drag-drop"
        onDragEnter={handleDrag}
        onDragOver={handleDrag}
        onDragLeave={handleDrag}
        onDrop={handleDrop}
        onClick={triggerFileInput}
        className={`relative p-5 rounded-xl border border-dashed transition-all duration-200 cursor-pointer flex flex-col items-center justify-center text-center ${
          dragActive
            ? "border-emerald-500 bg-emerald-500/10"
            : "border-[#27272a] bg-[#18181b]/20 hover:border-gray-700 hover:bg-[#18181b]/50"
        }`}
      >
        <input
          type="file"
          ref={fileInputRef}
          onChange={handleFileUpload}
          accept=".csv"
          className="hidden"
        />
        <div className="p-3 bg-gray-900/60 rounded-full border border-[#27272a] mb-2">
          <Upload className="w-5 h-5 text-gray-400" />
        </div>
        <p className="text-xs font-medium text-gray-300">
          Drag & Drop CSV here or <span className="text-emerald-500 underline hover:text-[#34d399]">browse files</span>
        </p>
        <div className="mt-1 flex items-center justify-center gap-1.5 text-[10px] font-mono text-gray-500">
          <FileCode className="w-3.5 h-3.5" />
          <span>Expected headers: "date, sales" or "ds, y"</span>
        </div>
      </div>

      {/* Feedback Messages */}
      {uploadStatus.status === "success" && (
        <div id="upload-feedback-success" className="p-3.5 bg-green-500/10 border border-green-500/20 rounded-xl flex items-start gap-2.5">
          <CheckCircle className="w-4 h-4 text-green-500 shrink-0 mt-0.5" />
          <div className="text-xs text-green-400">
            {uploadStatus.msg}
          </div>
        </div>
      )}

      {uploadStatus.status === "error" && (
        <div id="upload-feedback-error" className="p-3.5 bg-red-500/10 border border-red-500/20 rounded-xl flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
          <div className="text-xs text-red-400">
            <strong>Upload failure:</strong> {uploadStatus.msg}
          </div>
        </div>
      )}

      {/* Concept Box */}
      <div className="p-3.5 rounded-xl bg-gray-900/30 border border-[#27272a] text-xs text-gray-400 leading-relaxed">
        <div className="flex items-center gap-1.5 text-gray-200 font-medium mb-1">
          <HelpCircle className="w-3.5 h-3.5 text-emerald-500" />
          <span>Forecasting Concept Spot Check</span>
        </div>
        Prophet models time series with three additive parameters: <strong>Trend</strong> (overall direction ignoring peaks), <strong>Seasonality</strong> (cyclical repetitive waveforms), and <strong>Holidays</strong> (unusual outlier dates). Try tweaking parameters below to watch predictions reorganize!
      </div>
    </div>
  );
}
