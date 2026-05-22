import React, { useState, useEffect } from "react";
import { ForecastConfig, SalesRecord } from "./types";
import { runForecast, getDemoDatasets } from "./utils/forecaster";
import DatasetSelector from "./components/DatasetSelector";
import ForecastParameters from "./components/ForecastParameters";
import ForecastingChart from "./components/ForecastingChart";
import MetricsPanel from "./components/MetricsPanel";
import AiAnalysis from "./components/AiAnalysis";

import { TrendingUp, Sliders, LineChart, FileText, BarChart, CalendarDays, KeyRound, HelpCircle, User, Briefcase } from "lucide-react";

export default function App() {
  const demos = getDemoDatasets();
  
  // 1. Initial State Definitions
  const [selectedDatasetName, setSelectedDatasetName] = useState(demos[0].name);
  const [selectedGenre, setSelectedGenre] = useState(demos[0].genre);
  const [historyRecords, setHistoryRecords] = useState<SalesRecord[]>(demos[0].records);

  // Default parameters config
  const [config, setConfig] = useState<ForecastConfig>({
    growth: "linear",
    carryingCapacity: 2200,
    growthRateAdjust: 0,
    horizonDays: 180,
    weeklySeasonalityEnabled: true,
    yearlySeasonalityEnabled: true,
    seasonalityStrength: 1.0,
    confidenceIntervalWidth: 95,
    holidays: [
      { id: "h1", name: "Black Friday Spike", date: "11-28", multiplier: 1.55 },
      { id: "h2", name: "Post-Holiday Dip", date: "01-05", multiplier: 0.70 },
      { id: "h3", name: "Summer Sale Boost", date: "07-15", multiplier: 1.25 },
    ],
  });

  // Calculate maximum historical peak to assist logistic growth carrying-capacity bounds on initial mount
  const maxHistoricVal = historyRecords.length > 0 ? Math.max(...historyRecords.map(r => r.sales)) : 1000;

  // Whenever dataset switches, adjust carrying capacity ceiling to twice the historical maximum of new dataset for security
  const handleDatasetSelected = (name: string, records: SalesRecord[], genre: string) => {
    setSelectedDatasetName(name);
    setHistoryRecords(records);
    setSelectedGenre(genre);

    const newMax = records.length > 0 ? Math.max(...records.map(r => r.sales)) : 1000;
    setConfig(prev => ({
      ...prev,
      carryingCapacity: Math.round(newMax * 1.5),
    }));
  };

  // 2. Perform Real-Time Local Forecasting Calculations
  // Any parameter adjustment in config re-runs runForecast instantly on-the-fly!
  const { combined, metrics } = runForecast(historyRecords, config);

  // Future Predictions subset used to inspect boundaries
  const forecastRecords = combined.filter((r) => r.isForecast);

  return (
    <div className="min-h-screen bg-[#09090b] text-[#fafafa] flex flex-col selection:bg-emerald-500 selection:text-black">
      
      {/* Visual Workspace Header */}
      <header className="border-b border-[#27272a] bg-[#111114]/80 sticky top-0 z-50 backdrop-blur-md px-6 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-gradient-to-tr from-emerald-500 to-emerald-600 rounded-xl text-black shadow-lg shadow-emerald-500/10">
            <TrendingUp className="w-5.5 h-5.5 stroke-[2.5]" />
          </div>
          <div>
            <h1 className="text-base font-extrabold text-[#fafafa] tracking-tight flex items-center gap-2">
              <span className="font-semibold text-lg tracking-tight">Sales<span className="text-emerald-500 font-extrabold">Forecaster</span></span>
              <span className="text-[10px] font-mono font-medium px-2 py-0.5 rounded-full bg-[#18181b] border border-[#27272a] text-blue-400">
                PROPHET MATH ARCH
              </span>
            </h1>
            <p className="text-xs text-[#a1a1aa] font-medium mt-0.5">
              Additive seasonal time series forecasting modeling trend decomposition & holiday modifiers.
            </p>
          </div>
        </div>

        {/* Global Credentials metadata summaries */}
        <div className="flex items-center gap-3 shrink-0 self-start md:self-center">
          <div className="flex flex-col items-end text-[11px] font-mono text-[#71717a] leading-tight">
            <span className="text-[#a1a1aa]">Date: 2026-05-21 UTC</span>
            <span className="text-emerald-500/80">Developer Workspace</span>
          </div>
          <div className="h-8 w-px bg-[#27272a]" />
          <div className="p-2 bg-[#18181b] rounded-lg border border-[#27272a] flex items-center gap-2">
            <User className="w-4 h-4 text-[#a1a1aa]" />
            <div className="text-left leading-none">
              <p className="text-[10px] font-bold text-[#fafafa]">XETZ</p>
              <p className="text-[8px] text-[#71717a] mt-0.5">Admin</p>
            </div>
          </div>
        </div>
      </header>

      {/* Main Container Dashboard */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 md:p-6 grid gap-6 lg:grid-cols-12 items-start">
        
        {/* Left Side: Parameters, Holidays, Datasets Choose panels (5 cols) */}
        <div className="lg:col-span-12 xl:col-span-5 space-y-6">
          <div className="bg-[#111114] border border-[#27272a] rounded-2xl p-5 space-y-6">
            
            {/* Choose Dataset Selection component */}
            <DatasetSelector
              onSelected={handleDatasetSelected}
              selectedId={selectedDatasetName}
            />
            
            {/* Parameters configuration Adjuster component */}
            <ForecastParameters
              config={config}
              onChange={setConfig}
              maxHistoricalSales={maxHistoricVal}
            />
            
          </div>
        </div>

        {/* Right Side: Primary Chart visualizer, Error metrics deck, Gemini strategy report (7 cols) */}
        <div className="lg:col-span-12 xl:col-span-7 space-y-6 animate-fade-in">
          
          {/* Active Dataset Identity strip */}
          <div className="p-4 rounded-xl bg-[#18181b] border border-[#27272a] flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-[#111114] rounded-lg text-emerald-500">
                <Briefcase className="w-4.5 h-4.5" />
              </div>
              <div>
                <span className="text-[10px] text-[#a1a1aa] font-bold uppercase tracking-wider block">Currently Forecasting Profile</span>
                <h4 className="text-sm font-semibold text-[#fafafa] flex items-center gap-2">
                  <span>{selectedDatasetName}</span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                    {selectedGenre}
                  </span>
                </h4>
              </div>
            </div>
            <div className="text-right font-mono text-[11px] text-[#71717a]">
              {config.horizonDays}d Horizon Forecasted
            </div>
          </div>

          {/* Primary Recharts Visualization Section with sub-tabs decomposition */}
          <ForecastingChart
            data={combined}
            config={config}
          />

          {/* Mathematical assessment score metrics panel */}
          <MetricsPanel
            metrics={metrics}
            historyRecords={historyRecords}
          />

          {/* Intelligent Automated Gemini Forecast strategic planner */}
          <AiAnalysis
            historyRecords={historyRecords}
            forecastRecords={forecastRecords}
            metrics={metrics}
            config={config}
            genre={selectedGenre}
          />
          
        </div>
      </main>

      {/* Developer footer credits */}
      <footer className="border-t border-[#27272a] bg-[#111114] px-6 py-4 flex items-center justify-between text-[11px] text-[#71717a] font-mono mt-auto shrink-0">
        <span>Represent by Rajendra Kumar Sahu &bull; Sales Forecast Model</span>
        <span>Additive Decomposition (Trend + Seasonality + Holidays)</span>
      </footer>
    </div>
  );
}
