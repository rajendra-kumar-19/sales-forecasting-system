import React, { useState } from "react";
import { SalesRecord, ForecastConfig, MetricResults, AiStrategyReport } from "../types";
import { Sparkles, Brain, Cpu, MessageSquare, ShieldAlert, BarChart3, Download, Play, CheckCircle2, ChevronRight, AlertCircle } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

interface AiAnalysisProps {
  historyRecords: SalesRecord[];
  forecastRecords: SalesRecord[];
  metrics: MetricResults;
  config: ForecastConfig;
  genre: string;
}

export default function AiAnalysis({ historyRecords, forecastRecords, metrics, config, genre }: AiAnalysisProps) {
  const [loading, setLoading] = useState(false);
  const [report, setReport] = useState<AiStrategyReport | null>(null);
  const [hasApiKeyWarning, setHasApiKeyWarning] = useState(false);
  const [loadingPhraseIndex, setLoadingPhraseIndex] = useState(0);
  const [selectedScenario, setSelectedScenario] = useState<"conservative" | "balanced" | "aggressive">("balanced");

  const loadingPhrases = [
    "Decomposing additive seasonal vectors...",
    "Fitting piecewise growth trend models...",
    "Injecting custom promotional holiday weights...",
    "Structuring confidence limits under variance...",
    "Consulting Gemini CFO Intelligence Agent...",
    "Structuring tactical business directiveness...",
  ];

  const handleRunAiAnalysis = async () => {
    setLoading(true);
    setReport(null);
    setHasApiKeyWarning(false);

    // Rotate phrases slowly
    const interval = setInterval(() => {
      setLoadingPhraseIndex((prev) => (prev + 1) % loadingPhrases.length);
    }, 2800);

    try {
      // Find peak forecast and valley forecast
      const sortedForecast = [...forecastRecords].sort((a, b) => b.sales - a.sales);
      const peakVal = sortedForecast[0]?.sales || 0;
      const peakDate = sortedForecast[0]?.date || "N/A";

      const sortedValleys = [...forecastRecords].sort((a, b) => a.sales - b.sales);
      const valleyVal = sortedValleys[0]?.sales || 0;
      const valleyDate = sortedValleys[0]?.date || "N/A";

      // Compute simple stats for historical averages
      const histSales = historyRecords.map(r => r.sales);
      const histTotal = histSales.reduce((a, b) => a + b, 0);
      const histAvg = parseFloat((histTotal / (histSales.length || 1)).toFixed(2));
      const histMax = histSales.length > 0 ? Math.max(...histSales) : 0;
      const histMin = histSales.length > 0 ? Math.min(...histSales) : 0;

      const payload = {
        historyMetrics: metrics,
        forecastPeaksValleys: {
          peakVal,
          peakDate,
          valleyVal,
          valleyDate,
        },
        config,
        domainGenre: genre,
        dataSummary: {
          avgSales: histAvg,
          maxSales: histMax,
          minSales: histMin,
        },
      };

      const response = await fetch("/api/forecast/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const resData = await response.json();
      clearInterval(interval);

      if (resData.error === "GEMINI_API_KEY_MISSING") {
        setHasApiKeyWarning(true);
        setReport(resData.fallbackReport);
      } else if (resData.report) {
        setReport(resData.report);
      } else {
        throw new Error(resData.message || "Unspecified response format error.");
      }
    } catch (err) {
      console.error(err);
      clearInterval(interval);
      // Construct a premium responsive mock layout if server fails altogether
      setReport({
        executiveSummary: "System offline. This indicates the local Express backend route failed to resolve. Verify your Dev Server is restarted. Please review the detailed calculations below for mathematical time-series insights.",
        historicalInsights: [
          { finding: "Visualizing Seasonality Components", description: "Standard Weekly and Yearly harmonic cycles can be turned on or off. Check your model parameters inside the side configurations drawer.", criticality: "medium" }
        ],
        forecastObservations: [
          { period: "Next 30 Days Forecast Peak", peakSalesPotential: 1200, valleyRisk: 420, strategicDirective: "Keep inventory buffers high during weekends to capture maximum demand." }
        ],
        operationalDirectives: {
          inventoryLevel: "Establish standard stocking multipliers of 1.15x above median baseline rates.",
          staffingStrategy: "Prioritize weekend shifts to match Saturday-Sunday consumer surges.",
          marketingSpendAllocation: "Run target campaigns ahead of peak monthly sales dates."
        },
        scenarios: {
          conservative: "Save current physical surpluses. Invest in low-risk recurring programs.",
          balanced: "Maintain nominal staffing rates and keep standard promotional budgets.",
          aggressive: "Lease additional inventory space and scale advertising to capture total market growth."
        }
      });
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadPlaybook = () => {
    if (!report) return;

    const text = `=====================================================
GEMINI FORECAST CFO EXECUTIVE PLAYBOOK (${genre.toUpperCase()})
Generated on: ${new Date().toLocaleDateString()}
Confidence Interval Width: ${config.confidenceIntervalWidth}%
Growth Parameter: ${config.growth.toUpperCase()} (Adjust: ${Math.round(config.growthRateAdjust * 100)}%)
=====================================================

1. EXECUTIVE SUMMARY
-------------------
${report.executiveSummary}

2. HISTORICAL INSIGHTS & ANOMALIES
---------------------------------
${report.historicalInsights.map((ins, idx) => `[${idx+1}] ${ins.finding} (${ins.criticality.toUpperCase()})\n   ${ins.description}`).join("\n\n")}

3. DETAILED FORECAST OBSERVATIONS & HORIZONS
-------------------------------------------
${report.forecastObservations.map((obs, idx) => `[${idx+1}] Horizon Period: ${obs.period}\n   Projected Peak Potential: $${obs.peakSalesPotential}\n   Season Valley Risk: $${obs.valleyRisk}\n   Tactical Directive: ${obs.strategicDirective}`).join("\n\n")}

4. DEPARTMENTAL OPERATIONAL DIRECTIVES
-------------------------------------
- INVENTORY STOCKING BUFFER POLICY:
  ${report.operationalDirectives.inventoryLevel}

- LABOR & STAFF SHIFT SCHEDULING STRATEGY:
  ${report.operationalDirectives.staffingStrategy}

- ACQUISITION & DIGITAL MARKETING ALLOCATION:
  ${report.operationalDirectives.marketingSpendAllocation}

5. SCENARIO ADJUSTMENTS & PLAN-B COMPASS
---------------------------------------
[CONSERVATIVE SCENARIO]
${report.scenarios.conservative}

[BALANCED EXECUTION (BASE FORECAST)]
${report.scenarios.balanced}

[AGGRESSIVE EXPANSION SCALE]
${report.scenarios.aggressive}

=====================================================
Sales Forecasting System mathematical model fits are historical approximations
constructed under standard least-squares regression criteria.
=====================================================`;

    const blob = new Blob([text], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `CFO_Financial_Playbook_${genre.replace(/\s+/g, "_")}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* Run block banner */}
      {!report && !loading && (
        <div id="ai-trigger-banner" className="bg-gradient-to-br from-emerald-500/10 via-emerald-600/5 to-[#111114] p-6 rounded-2xl border border-emerald-500/10 flex flex-col items-center text-center space-y-4">
          <div className="p-3 bg-emerald-500/10 rounded-full border border-emerald-500/20 text-emerald-400">
            <Brain className="w-6 h-6 animate-pulse" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-gray-200">Consult Gemini CFO Analyst</h3>
            <p className="text-xs text-gray-400 max-w-md mx-auto mt-1 leading-relaxed">
              Feeds full historical fitting calculations, error variance indices, and forecasted peak matrices directly into the <strong>gemini-3.5-flash</strong> model to write a structured executive financial playbook.
            </p>
          </div>
          <button
            id="btn-run-ai-analysis"
            onClick={handleRunAiAnalysis}
            className="bg-emerald-500 hover:bg-emerald-400 text-black font-semibold text-xs py-2.5 px-6 rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Cpu className="w-4 h-4" />
            <span>Generate Strategic CFO Playbook</span>
          </button>
        </div>
      )}

      {/* Loading Canvas */}
      {loading && (
        <div id="ai-loading-panel" className="p-10 rounded-2xl border border-[#27272a] bg-gray-950/40 flex flex-col items-center justify-center space-y-5 text-center">
          <div className="relative flex items-center justify-center">
            <div className="w-12 h-12 border-2 border-emerald-500/20 border-t-emerald-500 rounded-full animate-spin" />
            <Brain className="w-5 h-5 text-emerald-500 absolute animate-pulse" />
          </div>
          <div className="space-y-1">
            <p className="text-xs font-semibold text-gray-200 font-mono tracking-wide animate-pulse">
              {loadingPhrases[loadingPhraseIndex]}
            </p>
            <p className="text-[10px] text-gray-500">
              Applying Bayesian-approximation algorithms to fitted coefficients...
            </p>
          </div>
        </div>
      )}

      {/* Report Showcase Panel */}
      <AnimatePresence>
        {report && !loading && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.3 }}
            className="space-y-5"
          >
            {/* Header control */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-gray-950/40 p-4 rounded-xl border border-[#27272a]">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-emerald-500/10 rounded-lg text-emerald-450">
                  <Brain className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-xs font-bold text-gray-200 uppercase tracking-wider">CFO Investment Playbook</h3>
                  <p className="text-[11px] text-gray-500">
                    Smart strategy synthesis for <strong>{genre}</strong>.
                  </p>
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  id="btn-re-run-ai"
                  onClick={handleRunAiAnalysis}
                  className="px-3 py-1.5 bg-gray-900 hover:bg-gray-800 text-gray-300 text-[11px] font-semibold rounded-lg border border-[#27272a] hover:border-gray-700 flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <Cpu className="w-3.5 h-3.5" />
                  <span>Recalculate Analysis</span>
                </button>
                <button
                  id="btn-export-playbook"
                  onClick={handleDownloadPlaybook}
                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-black text-[11px] font-bold rounded-lg flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export Report</span>
                </button>
              </div>
            </div>

            {/* Custom Secrets Indicator Banner */}
            {hasApiKeyWarning && (
              <div id="api-key-indicator-banner" className="p-3.5 bg-blue-500/10 border border-blue-500/20 rounded-xl flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                <div className="text-xs text-blue-300">
                  <p className="font-semibold">Standalone Evaluation Instance</p>
                  <p className="mt-0.5 leading-relaxed opacity-90">
                    No API key detected in your workspace secrets. A sample financial report has been pre-rendered below. To query your live customized values, insert your <strong>GEMINI_API_KEY</strong> into the **Settings &gt; Secrets** panel.
                  </p>
                </div>
              </div>
            )}

            {/* Section 1: Executive Dashboard Card */}
            <div id="cfo-summary-card" className="p-5 bg-gradient-to-br from-emerald-500/10 to-gray-950 rounded-2xl border border-emerald-500/15 relative overflow-hidden">
              <div className="absolute top-0 right-0 p-5 opacity-5">
                <Brain className="w-32 h-32" />
              </div>
              <h4 className="text-[10px] text-emerald-400 font-bold uppercase tracking-widest flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Executive Outlook Summary</span>
              </h4>
              <p className="mt-2.5 text-xs text-gray-200 leading-relaxed font-sans font-medium">
                {report.executiveSummary}
              </p>
            </div>

            {/* Section 2: Historical Insights anomalies */}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="p-4 bg-gray-950/40 border border-[#27272a] rounded-2xl space-y-3">
                <h4 className="text-xs font-semibold text-gray-400 uppercase tracking-widest">
                  Historical Anomaly Diagnostics
                </h4>

                <div className="space-y-2.5">
                  {report.historicalInsights.map((insight, idx) => (
                    <div
                      key={idx}
                      className="p-3 rounded-lg bg-gray-900/60 border border-[#27272a] flex items-start gap-2.5"
                    >
                      <span className={`text-[9px] font-bold px-1.5 py-0.5 uppercase tracking-wide rounded mt-0.5 ${
                        insight.criticality === "high" ? "bg-red-500/10 text-red-400" : insight.criticality === "medium" ? "bg-emerald-500/10 text-emerald-400" : "bg-blue-500/10 text-blue-400"
                      }`}>
                        {insight.criticality}
                      </span>
                      <div>
                        <h5 className="text-xs font-semibold text-gray-200">{insight.finding}</h5>
                        <p className="text-[11px] text-gray-400 mt-0.5 leading-relaxed">
                          {insight.description}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Forecast Peaks and Valleys Horizonal markers */}
              <div className="p-4 bg-gray-950/40 border border-[#27272a] rounded-2xl space-y-3">
                <h4 className="text-xs font-semibold text-gray-400 uppercase tracking-widest">
                  Forecast Temporal Milestones
                </h4>

                <div className="space-y-2.5">
                  {report.forecastObservations.map((obs, idx) => (
                    <div
                      key={idx}
                      className="p-3 rounded-lg bg-gray-900/60 border border-[#27272a] flex flex-col justify-between space-y-2"
                    >
                      <div className="flex justify-between items-center text-xs">
                        <span className="font-semibold text-gray-200">{obs.period}</span>
                        <div className="flex gap-2 font-mono text-[10px]">
                          <span className="text-emerald-400">Peak: ${obs.peakSalesPotential}</span>
                          <span className="text-rose-400">Valley: ${obs.valleyRisk}</span>
                        </div>
                      </div>
                      <p className="text-[11px] text-gray-400 leading-relaxed font-sans">
                        <strong>Action Directives:</strong> {obs.strategicDirective}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Section 3: Operational Departmental Bento Playbooks */}
            <div className="space-y-3">
              <h4 className="text-xs font-semibold text-gray-400 uppercase tracking-widest">
                Operational Departmental Directives
              </h4>

              <div className="grid gap-3 sm:grid-cols-3">
                {/* Inventory card */}
                <div id="directive-inventory" className="p-4 bg-gray-950/40 border border-[#27272a] rounded-xl space-y-2">
                  <span className="text-[10px] font-mono text-emerald-400 font-bold uppercase tracking-wider">Inventory & Buffer</span>
                  <p className="text-xs font-medium text-gray-300 leading-relaxed">
                    {report.operationalDirectives.inventoryLevel}
                  </p>
                </div>

                {/* Staffing strategy */}
                <div id="directive-staffing" className="p-4 bg-gray-950/40 border border-[#27272a] rounded-xl space-y-2">
                  <span className="text-[10px] font-mono text-purple-400 font-bold uppercase tracking-wider">Labor & Staff Shift Shift</span>
                  <p className="text-xs font-medium text-gray-300 leading-relaxed">
                    {report.operationalDirectives.staffingStrategy}
                  </p>
                </div>

                {/* Marketing spend strategy */}
                <div id="directive-marketing" className="p-4 bg-gray-950/40 border border-[#27272a] rounded-xl space-y-2">
                  <span className="text-[10px] font-mono text-cyan-400 font-bold uppercase tracking-wider">Marketing Capitalization</span>
                  <p className="text-xs font-medium text-gray-300 leading-relaxed">
                    {report.operationalDirectives.marketingSpendAllocation}
                  </p>
                </div>
              </div>
            </div>

            {/* Section 4: Dynamic Scenario Compass Adjusters */}
            <div className="p-4 bg-gray-950/40 border border-[#27272a] rounded-2xl space-y-3">
              <div className="flex items-center justify-between border-b border-gray-800/80 pb-2">
                <span className="text-xs font-semibold text-gray-400 uppercase tracking-widest">
                  Strategic Scenario Compass Planner
                </span>
                <span className="text-[10px] text-gray-500 font-mono">Plan-B Risk Playbook</span>
              </div>

              {/* Toggles */}
              <div className="flex gap-2">
                {(["conservative", "balanced", "aggressive"] as const).map((scen) => (
                  <button
                    key={scen}
                    id={`btn-toggle-scenario-${scen}`}
                    onClick={() => setSelectedScenario(scen)}
                    className={`flex-1 py-2 text-xs font-semibold rounded-lg border cursor-pointer capitalize transition-all ${
                      selectedScenario === scen
                        ? "border-emerald-500 bg-emerald-500/10 text-emerald-400"
                        : "border-[#27272a] bg-gray-950/40 text-gray-400 hover:text-gray-200"
                    }`}
                  >
                    {scen}
                  </button>
                ))}
              </div>

              {/* Active description */}
              <div className="p-3 bg-gray-950/80 rounded-xl border border-[#27272a]">
                <p className="text-xs text-gray-300 leading-relaxed">
                  {selectedScenario === "conservative" && report.scenarios.conservative}
                  {selectedScenario === "balanced" && report.scenarios.balanced}
                  {selectedScenario === "aggressive" && report.scenarios.aggressive}
                </p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
