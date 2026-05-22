import React, { useState } from "react";
import { MetricResults, SalesRecord } from "../types";
import { Calculator, Percent, Sparkles, TrendingUp, Info, HelpCircle } from "lucide-react";

interface MetricsPanelProps {
  metrics: MetricResults;
  historyRecords: SalesRecord[];
}

export default function MetricsPanel({ metrics, historyRecords }: MetricsPanelProps) {
  const [showExplanation, setShowExplanation] = useState(false);

  // Compute standard summaries
  const salesValues = historyRecords.map(r => r.sales);
  const totalVolume = salesValues.reduce((a, b) => a + b, 0);
  const avgSales = totalVolume / (historyRecords.length || 1);
  const maxSales = salesValues.length > 0 ? Math.max(...salesValues) : 0;
  const minSales = salesValues.length > 0 ? Math.min(...salesValues) : 0;

  const startDate = historyRecords.length > 0 ? historyRecords[0].date : "N/A";
  const endDate = historyRecords.length > 0 ? historyRecords[historyRecords.length - 1].date : "N/A";

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0,
    }).format(val || 0);
  };

  // Convert MAPE error into a human-readable "Prediction Accuracy Star Rating"
  const getAccuracyTier = (mape: number) => {
    if (mape <= 5) return { label: "Exceptional Fit", color: "text-emerald-400 bg-emerald-500/10 border-emerald-500/20" };
    if (mape <= 10) return { label: "High Quality Forecast", color: "text-emerald-400 bg-emerald-500/10 border-emerald-500/20" };
    if (mape <= 20) return { label: "Moderate Predictability", color: "text-teal-400 bg-teal-500/10 border-teal-500/20" };
    return { label: "Highly Volatile Trend", color: "text-rose-400 bg-rose-500/10 border-rose-500/20" };
  };

  const accuracyTier = getAccuracyTier(metrics.mape);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 id="metrics-deck-title" className="text-sm font-semibold tracking-wide text-gray-400 uppercase">
            Model Evaluation Diagnostics
          </h2>
          <p className="mt-0.5 text-xs text-gray-500">
            Assesses the accuracy of the additive model fitted against your actual sales history.
          </p>
        </div>

        <button
          id="btn-toggle-explain"
          onClick={() => setShowExplanation(!showExplanation)}
          className="text-xs text-emerald-500 font-medium hover:underline flex items-center gap-1 cursor-pointer"
        >
          <HelpCircle className="w-4 h-4" />
          <span>{showExplanation ? "Hide Explanations" : "Explain the Math"}</span>
        </button>
      </div>

      {/* Primary Metrics Grid */}
      <div className="grid gap-3 grid-cols-3">
        {/* MAE card */}
        <div id="metric-card-mae" className="p-3.5 bg-[#18181b] rounded-xl border border-[#27272a] flex flex-col justify-between">
          <div>
            <span className="text-[10px] text-gray-500 uppercase tracking-wider font-semibold block">Mean Absolute Error (MAE)</span>
            <span className="text-lg font-bold text-gray-100 font-mono mt-1 block">
              {formatCurrency(metrics.mae)}
            </span>
          </div>
          <p className="text-[10px] text-gray-500 leading-snug mt-2">
            Average dollar variance per transaction date. Lower is better.
          </p>
        </div>

        {/* MAPE card */}
        <div id="metric-card-mape" className="p-3.5 bg-[#18181b] rounded-xl border border-[#27272a] flex flex-col justify-between">
          <div>
            <span className="text-[10px] text-gray-500 uppercase tracking-wider font-semibold block">Mean Percentage Error (MAPE)</span>
            <span className="text-lg font-bold text-emerald-400 font-mono mt-1 block">
              {metrics.mape.toFixed(1)}%
            </span>
          </div>
          <p className="text-[10px] text-gray-500 leading-snug mt-2">
            Average relative percentage error versus actual records.
          </p>
        </div>

        {/* RMSE card */}
        <div id="metric-card-rmse" className="p-3.5 bg-[#18181b] rounded-xl border border-[#27272a] flex flex-col justify-between">
          <div>
            <span className="text-[10px] text-gray-500 uppercase tracking-wider font-semibold block">Root Mean Squared Error</span>
            <span className="text-lg font-bold text-gray-100 font-mono mt-1 block">
              {formatCurrency(metrics.rmse)}
            </span>
          </div>
          <p className="text-[10px] text-gray-500 leading-snug mt-2">
            Amplifies large outlier modeling errors. Highly sensitive benchmark.
          </p>
        </div>
      </div>

      {/* Mathematical Explanation Box */}
      {showExplanation && (
        <div id="math-explanation-box" className="p-4 bg-[#111114] border border-[#27272a] rounded-xl space-y-3 shadow-inner text-xs text-gray-400">
          <h3 className="font-semibold text-gray-200 flex items-center gap-1.5">
            <Calculator className="w-4 h-4 text-emerald-500" />
            <span>How does the Forecaster fit dates?</span>
          </h3>
          <p className="leading-relaxed">
            The additive regression engine splits each sales record date into three parameters:
          </p>
          <ul className="list-disc pl-5 space-y-2 leading-relaxed">
            <li>
              <strong>Piecewise Trend</strong>: Computes underlying growth lines. For instance, <span className="text-gray-200">Linear</span> finds $y = mx + b$ slope weights, <span className="text-gray-200">Exponential</span> acts on exponential log slopes, and <span className="text-gray-200">Logistic</span> constrains growth beneath a carrying capacity limit.
            </li>
            <li>
              <strong>Weekly Residual Index</strong>: Captures weekly repetitive sales cycles (such as restaurant weekend spikes). Re-estimates residual deviations (Actual Sales minus Trend Sales) grouped by day of the week, centering the sum to zero.
            </li>
            <li>
              <strong>Yearly Harmonic Index</strong>: Groups remaining residuals by month, smoothly interpolating between them using linear weights to generate a consistent seasonal sine-like curve representing monthly weather or holiday anomalies.
            </li>
          </ul>
        </div>
      )}

      {/* Dataset Records Summary Banner */}
      <div className="p-4 bg-gray-900/30 rounded-xl border border-[#27272a] grid gap-4 grid-cols-2 sm:grid-cols-4 font-sans">
        <div>
          <span className="text-[10px] text-gray-500 font-medium">Historical Boundaries</span>
          <p className="text-xs text-gray-300 font-mono mt-0.5 whitespace-nowrap">
            {startDate} to {endDate}
          </p>
        </div>
        <div>
          <span className="text-[10px] text-gray-500 font-medium">Data Point Density</span>
          <p className="text-xs text-gray-300 font-mono mt-0.5">
            {metrics.historyCount} training records
          </p>
        </div>
        <div>
          <span className="text-[10px] text-gray-500 font-medium text-right">Average Sales Peak</span>
          <p className="text-xs text-gray-300 font-mono mt-0.5 text-emerald-400 font-semibold">
            {formatCurrency(avgSales)} / day
          </p>
        </div>
        <div>
          <span className="text-[10px] text-gray-500 font-medium">Historic Peak Record</span>
          <p className="text-xs text-gray-300 font-mono mt-0.5">
            {formatCurrency(maxSales)}
          </p>
        </div>
      </div>

      {/* Predictability Index Banner */}
      <div className={`p-3 border rounded-xl flex items-center justify-between text-xs ${accuracyTier.color}`}>
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-emerald-500 shrink-0" />
          <span>
            Model Predictability Rating: <strong>{accuracyTier.label}</strong>
          </span>
        </div>
        <span className="text-[10.5px] font-mono opacity-80">
          MAPE Error Level: {metrics.mape.toFixed(2)}%
        </span>
      </div>
    </div>
  );
}
