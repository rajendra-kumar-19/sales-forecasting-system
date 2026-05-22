import React, { useState } from "react";
import { SalesRecord, ForecastConfig } from "../types";
import {
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  AreaChart,
  Area,
  Line,
  BarChart,
  Bar,
} from "recharts";
import { LineChart } from "recharts";
import { TrendingUp, CalendarDays, History, Sparkles, SlidersHorizontal, Info } from "lucide-react";

interface ForecastingChartProps {
  data: SalesRecord[];
  config: ForecastConfig;
}

export default function ForecastingChart({ data, config }: ForecastingChartProps) {
  const [activeTab, setActiveTab] = useState<"forecast" | "decomposition">("forecast");
  const [decompSubTab, setDecompSubTab] = useState<"trend" | "weekly" | "yearly">("trend");

  // Filter data for components representation
  const historical = data.filter(d => !d.isForecast);
  const forecasted = data.filter(d => d.isForecast);

  // Formatting currency helper
  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0,
    }).format(val);
  };

  // Humanize short dates e.g. "2024-03-12" to "Mar 12, 24"
  const formatDateLabel = (dateStr: string) => {
    if (!dateStr) return "";
    const options: Intl.DateTimeFormatOptions = { month: "short", day: "numeric", year: "2-digit" };
    return new Date(dateStr).toLocaleDateString("en-US", options);
  };

  // Custom tooltips to present clean figures
  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      const record = payload[0].payload as SalesRecord;
      const isProjected = record.isForecast;

      return (
        <div id="recharts-custom-tooltip" className="p-3 bg-gray-950/95 border border-[#27272a] rounded-lg text-xs space-y-1.5 shadow-xl font-sans">
          <p className="font-semibold text-gray-200">{formatDateLabel(record.date)}</p>
          <div className="flex items-center gap-1.5">
            <span className={`w-2 h-2 rounded-full ${isProjected ? "bg-emerald-500" : "bg-gray-400"}`} />
            <span className="text-gray-400">{isProjected ? "Projected Sales:" : "Actual Sales:"}</span>
            <span className="font-semibold text-white font-mono">{formatCurrency(record.sales)}</span>
          </div>

          {/* Shaded boundaries detail */}
          {record.salesLower !== undefined && record.salesUpper !== undefined && (
            <div className="pt-1 border-t border-[#27272a] text-[10px] text-gray-400 space-y-0.5 font-mono">
              <p>Upper Bound: {formatCurrency(record.salesUpper)}</p>
              <p>Lower Bound: {formatCurrency(record.salesLower)}</p>
              <p className="text-[9px] text-[#10b981]/80 italic">
                *Prophet {config.confidenceIntervalWidth}% Confidence Range
              </p>
            </div>
          )}

          {/* Model components detail */}
          {record.trend !== undefined && (
            <div className="pt-1 border-t border-gray-800/80 text-[10px] text-gray-500 space-y-0.5">
              <p>Underlying Trend: {formatCurrency(record.trend)}</p>
              {config.weeklySeasonalityEnabled && (
                <p>Weekly Seasonality: {record.weeklySeasonality! >= 0 ? "+" : ""}{formatCurrency(record.weeklySeasonality!)}</p>
              )}
              {config.yearlySeasonalityEnabled && (
                <p>Yearly Seasonality: {record.yearlySeasonality! >= 0 ? "+" : ""}{formatCurrency(record.yearlySeasonality!)}</p>
              )}
              {record.holidayEffect && record.holidayEffect !== 0 ? (
                <p className="text-emerald-500/95">Event Overlay: +{formatCurrency(record.holidayEffect)}</p>
              ) : null}
            </div>
          )}
        </div>
      );
    }
    return null;
  };

  // Preparing components decomposition data:
  // --- 1. Linear Trend series
  const trendData = data.map(d => ({
    date: d.date,
    trend: d.trend || 0,
  }));

  // --- 2. Weekly seasonality components relative impact bar
  const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  // Pull arbitrary record representing each day of the week to show weekly weight
  const weeklyWeights = days.map((day, dIdx) => {
    // Find record with this day of week
    const sample = data.find(rec => new Date(rec.date).getDay() === dIdx);
    return {
      day: day.slice(0, 3), // short 'Mon', 'Tue'
      impact: sample?.weeklySeasonality || 0,
    };
  });

  // --- 3. Yearly wave
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const yearlyWeights = months.map((m, mIdx) => {
    const sample = data.find(rec => new Date(rec.date).getMonth() === mIdx);
    return {
      month: m,
      impact: sample?.yearlySeasonality || 0,
    };
  });

  return (
    <div className="flex flex-col h-full bg-[#18181b] rounded-2xl border border-[#27272a] p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 id="chart-panel-heading" className="text-base font-semibold text-gray-100 flex items-center gap-2">
            <History className="w-5 h-5 text-emerald-500" />
            <span>Interactive Sales Projections & Diagnostics</span>
          </h2>
          <p className="text-xs text-gray-500">
            Render historical trends side-by-side with upcoming projections and seasonal decay intervals.
          </p>
        </div>

        {/* Major Tabs */}
        <div className="flex self-start sm:self-center p-0.5 bg-gray-900 border border-[#27272a] rounded-lg">
          <button
            id="tab-chart-forecast"
            onClick={() => setActiveTab("forecast")}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              activeTab === "forecast" ? "bg-emerald-600 text-black font-bold" : "text-gray-400 hover:text-gray-200"
            }`}
          >
            Sales Forecast
          </button>
          <button
            id="tab-chart-decomposition"
            onClick={() => setActiveTab("decomposition")}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              activeTab === "decomposition" ? "bg-emerald-600 text-black font-bold" : "text-gray-400 hover:text-gray-200"
            }`}
          >
            Components Decomposition
          </button>
        </div>
      </div>

      <div className="flex-1 min-h-[360px] relative">
        {/* Render forecast projections chart */}
        {activeTab === "forecast" && (
          <ResponsiveContainer width="100%" height={380}>
            <AreaChart data={data} margin={{ top: 10, right: 10, left: -5, bottom: 0 }}>
              <defs>
                {/* Visual gradient for history versus prediction boundaries */}
                <linearGradient id="actualGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#3f3f46" stopOpacity={0.1} />
                  <stop offset="95%" stopColor="#3f3f46" stopOpacity={0.0} />
                </linearGradient>
                <linearGradient id="forecastGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.15} />
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0.0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
              <XAxis
                dataKey="date"
                stroke="#71717a"
                style={{ fontSize: 10 }}
                tickFormatter={(val) => {
                  const d = new Date(val);
                  return d.toLocaleDateString("en-US", { month: "short", year: "2-digit" });
                }}
                tickLine={false}
                axisLine={false}
                minTickGap={45}
              />
              <YAxis
                stroke="#71717a"
                style={{ fontSize: 10, fontFamily: "monospace" }}
                tickFormatter={(val) => `$${val}`}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip content={<CustomTooltip />} />
              <Legend verticalAlign="top" height={36} wrapperStyle={{ fontSize: 11 }} />

              {/* Shaded uncertainty bands (lower to upper limit) */}
              <Area
                name="Confidence Range"
                type="monotone"
                dataKey="salesUpper"
                stroke="none"
                fill="#10b981"
                fillOpacity={0.05}
                connectNulls
              />
              <Area
                type="monotone"
                dataKey="salesLower"
                stroke="none"
                fill="#09090b"
                fillOpacity={0.8}
                connectNulls
              />

              {/* Shaded actual filled area for history */}
              <Area
                name="Actual Sales Area"
                type="monotone"
                dataKey={(rec: SalesRecord) => (!rec.isForecast ? rec.sales : null)}
                stroke="none"
                fill="url(#actualGradient)"
              />

              {/* Solid History Line */}
              <Line
                name="Actual Historical Sales"
                type="monotone"
                dataKey={(rec: SalesRecord) => (!rec.isForecast ? rec.sales : null)}
                stroke="#3f3f46"
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 5, stroke: "#111114", strokeWidth: 2 }}
              />

              {/* Dashed Forecast Line */}
              <Line
                name={`Future Trend Forecast (${config.growth})`}
                type="monotone"
                dataKey={(rec: SalesRecord) => (rec.isForecast ? rec.sales : null)}
                stroke="#10b981"
                strokeWidth={3}
                strokeDasharray="6 4"
                dot={false}
                activeDot={{ r: 5, stroke: "#111114", strokeWidth: 2 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        )}

        {/* Render structural mathematical components decomposition */}
        {activeTab === "decomposition" && (
          <div className="space-y-4">
            {/* Subtabs chooser */}
            <div className="flex gap-2 border-b border-[#27272a] pb-2">
              <button
                id="decomp-trend-tab"
                onClick={() => setDecompSubTab("trend")}
                className={`px-3 py-1 text-xs font-medium rounded-lg flex items-center gap-1 cursor-pointer transition-colors ${
                  decompSubTab === "trend" ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/30" : "text-gray-400 border border-transparent hover:text-gray-200"
                }`}
              >
                <TrendingUp className="w-3.5 h-3.5" />
                <span>Long-Term Trend Model</span>
              </button>
              <button
                id="decomp-weekly-tab"
                onClick={() => setDecompSubTab("weekly")}
                className={`px-3 py-1 text-xs font-medium rounded-lg flex items-center gap-1 cursor-pointer transition-colors ${
                  decompSubTab === "weekly" ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/30" : "text-gray-400 border border-transparent hover:text-gray-200"
                }`}
              >
                <CalendarDays className="w-3.5 h-3.5" />
                <span>Weekly Seasonalities</span>
              </button>
              <button
                id="decomp-yearly-tab"
                onClick={() => setDecompSubTab("yearly")}
                className={`px-3 py-1 text-xs font-medium rounded-lg flex items-center gap-1 cursor-pointer transition-colors ${
                  decompSubTab === "yearly" ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/30" : "text-gray-400 border border-transparent hover:text-gray-200"
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Yearly Seasonalities</span>
              </button>
            </div>

            <div className="min-h-[290px]">
              {decompSubTab === "trend" && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs text-gray-400 bg-gray-900/40 p-2.5 rounded-lg border border-[#27272a]">
                    <div className="flex items-center gap-1.5 leading-relaxed">
                      <Info className="w-4 h-4 text-emerald-500 shrink-0" />
                      <span>The underlying rate of growth isolated from cyclic weekly sales rushes and winter/summer seasonal fluctuations. Currently utilizing <strong>{config.growth}</strong> parameters.</span>
                    </div>
                  </div>
                  <ResponsiveContainer width="100%" height={260}>
                    <LineChart data={trendData} margin={{ top: 10, right: 10, left: -5, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#222" />
                      <XAxis
                        dataKey="date"
                        stroke="#71717a"
                        style={{ fontSize: 9 }}
                        tickFormatter={(val) => {
                          const d = new Date(val);
                          return d.toLocaleDateString("en-US", { month: "short", year: "2-digit" });
                        }}
                        tickLine={false}
                      />
                      <YAxis stroke="#71717a" style={{ fontSize: 9, fontFamily: "monospace" }} tickFormatter={(val) => `$${val}`} tickLine={false} />
                      <Tooltip formatter={(value) => [formatCurrency(Number(value)), "Base Trend Value"]} />
                      <Line type="monotone" dataKey="trend" stroke="#3b82f6" strokeWidth={2} dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}

              {decompSubTab === "weekly" && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs text-gray-400 bg-gray-900/40 p-2.5 rounded-lg border border-[#27272a]">
                    <div className="flex items-center gap-1.5 leading-relaxed">
                      <Info className="w-4 h-4 text-emerald-500 shrink-0" />
                      <span>{config.weeklySeasonalityEnabled ? "Calculated average deviation per weekday from the baseline trend. Weekend rushes and weekday drops are balanced to sum to zero." : "Weekly seasonality calculation is currently disabled in parameters."}</span>
                    </div>
                  </div>
                  {config.weeklySeasonalityEnabled ? (
                    <ResponsiveContainer width="100%" height={260}>
                      <BarChart data={weeklyWeights} margin={{ top: 10, right: 10, left: -5, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#222" />
                        <XAxis dataKey="day" stroke="#71717a" style={{ fontSize: 10 }} />
                        <YAxis stroke="#71717a" style={{ fontSize: 9, fontFamily: "monospace" }} tickFormatter={(val) => `${val >= 0 ? "+" : ""}$${val}`} tickLine={false} />
                        <Tooltip formatter={(value) => [formatCurrency(Number(value)), "Average Weekly Deviation"]} />
                        <Bar
                          dataKey="impact"
                          fill={(data: any) => (data.impact >= 0 ? "#10b981" : "#f43f5e")}
                          radius={[4, 4, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="h-[220px] flex items-center justify-center text-xs text-gray-500 italic">
                      Enable Weekly Seasonality in the parameter tab to view weekly deviation weights.
                    </div>
                  )}
                </div>
              )}

              {decompSubTab === "yearly" && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs text-gray-400 bg-gray-900/40 p-2.5 rounded-lg border border-[#27272a]">
                    <div className="flex items-center gap-1.5 leading-relaxed">
                      <Info className="w-4 h-4 text-emerald-500 shrink-0" />
                      <span>{config.yearlySeasonalityEnabled ? "Calculated yearly seasonal wave factors across Jan-Dec. Demonstrates summer peaks and post-holiday seasonal valleys." : "Yearly seasonality calculation is currently disabled."}</span>
                    </div>
                  </div>
                  {config.yearlySeasonalityEnabled ? (
                    <ResponsiveContainer width="100%" height={260}>
                      <LineChart data={yearlyWeights} margin={{ top: 10, right: 10, left: -5, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#222" />
                        <XAxis dataKey="month" stroke="#71717a" style={{ fontSize: 10 }} />
                        <YAxis stroke="#71717a" style={{ fontSize: 9, fontFamily: "monospace" }} tickFormatter={(val) => `${val >= 0 ? "+" : ""}$${val}`} tickLine={false} />
                        <Tooltip formatter={(value) => [formatCurrency(Number(value)), "Yearly Factor Offset"]} />
                        <Line type="monotone" dataKey="impact" stroke="#10b981" strokeWidth={2.5} dot={{ r: 4 }} />
                      </LineChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="h-[220px] flex items-center justify-center text-xs text-gray-500 italic">
                      Enable Yearly Seasonality in the parameter tab to view monthly trend fluctuations.
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between text-[10px] text-gray-550 pt-2 border-t border-[#27272a] font-mono">
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-1.5 bg-gray-500 rounded" />
          <span>Solid Gray: Historical Actuals</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-3 h-1.5 border-t-2 border-dashed border-emerald-500" />
          <span>Dashed Emerald: Projected Forecast</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-3 h-1.5 bg-emerald-500/10 rounded" />
          <span>Shaded: Uncertainty Bound Interval</span>
        </div>
      </div>
    </div>
  );
}
