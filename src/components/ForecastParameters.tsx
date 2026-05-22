import React, { useState } from "react";
import { ForecastConfig, CustomHoliday, GrowthType } from "../types";
import { Sliders, Calendar, Percent, Plus, X, RotateCcw, ShieldAlert, Sparkles } from "lucide-react";

interface ForecastParametersProps {
  config: ForecastConfig;
  onChange: (newConfig: ForecastConfig) => void;
  maxHistoricalSales: number;
}

export default function ForecastParameters({ config, onChange, maxHistoricalSales }: ForecastParametersProps) {
  const [newHolidayName, setNewHolidayName] = useState("");
  const [newHolidayDate, setNewHolidayDate] = useState("12-25"); // MM-DD
  const [newHolidayMult, setNewHolidayMult] = useState(1.4); // +40%

  const updateParam = <K extends keyof ForecastConfig>(key: K, value: ForecastConfig[K]) => {
    onChange({
      ...config,
      [key]: value,
    });
  };

  const handleReset = () => {
    onChange({
      growth: "linear",
      carryingCapacity: Math.round(maxHistoricalSales * 1.5),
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
  };

  const handleAddHoliday = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newHolidayName.trim()) return;

    // Standardize month-day format e.g. "12-25"
    let formattedDate = newHolidayDate.trim();
    const parts = formattedDate.split("-");
    if (parts.length === 2) {
      const mm = parts[0].padStart(2, "0");
      const dd = parts[1].padStart(2, "0");
      formattedDate = `${mm}-${dd}`;
    } else {
      formattedDate = "12-25";
    }

    const newH: CustomHoliday = {
      id: "h-" + Date.now(),
      name: newHolidayName.trim(),
      date: formattedDate,
      multiplier: parseFloat(newHolidayMult.toString()),
    };

    updateParam("holidays", [...config.holidays, newH]);
    setNewHolidayName("");
  };

  const handleRemoveHoliday = (id: string) => {
    updateParam("holidays", config.holidays.filter(h => h.id !== id));
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 id="parameter-editor-title" className="text-sm font-semibold tracking-wide text-gray-400 uppercase">
            2. Configure Forecasting Model
          </h2>
          <p className="mt-1 text-xs text-gray-500">
            Tweak mathematical hyper-parameters to align with actual market predictions.
          </p>
        </div>
        <button
          id="btn-params-reset"
          onClick={handleReset}
          className="p-1 px-2 rounded-lg bg-gray-900 border border-gray-800 text-[11px] text-gray-400 hover:text-white flex items-center gap-1 hover:border-gray-700 cursor-pointer"
          title="Reset to defaults"
        >
          <RotateCcw className="w-3 h-3" />
          <span>Reset</span>
        </button>
      </div>

      <div className="p-4 bg-gray-950/40 rounded-xl border border-gray-800 space-y-4">
        {/* Trend Section */}
        <div>
          <label className="block text-xs font-medium text-gray-300">
            Growth Trend Curve Pattern
          </label>
          <div className="grid grid-cols-3 gap-2 mt-1.5">
            {(["linear", "logistic", "exponential"] as GrowthType[]).map((type) => (
              <button
                key={type}
                id={`btn-growth-${type}`}
                type="button"
                onClick={() => updateParam("growth", type)}
                className={`py-2 text-xs font-medium rounded-lg border transition-all cursor-pointer ${
                  config.growth === type
                    ? "border-emerald-500 bg-emerald-500/10 text-emerald-400"
                    : "border-gray-800 bg-gray-900/40 hover:bg-gray-900 text-gray-400 hover:text-gray-200"
                }`}
              >
                {type.charAt(0).toUpperCase() + type.slice(1)}
              </button>
            ))}
          </div>
          <p className="mt-1 text-[11px] text-gray-500">
            {config.growth === "linear" && "Models steady, constant growth or decline over time."}
            {config.growth === "exponential" && "Models accelerating growth, ideal for aggressive user/volume scaling SaaS."}
            {config.growth === "logistic" && "Models growth with a Carrying Capacity ceiling, capturing late-stage saturation."}
          </p>
        </div>

        {/* Logistic carrying capacity ceiling */}
        {config.growth === "logistic" && (
          <div className="p-3 bg-indigo-950/20 rounded-lg border border-indigo-500/20">
            <label className="block text-xs font-medium text-indigo-300">
              Carrying Capacity Ceiling (Target Limit)
            </label>
            <input
              id="input-carrying-capacity"
              type="number"
              value={config.carryingCapacity}
              onChange={(e) => updateParam("carryingCapacity", Math.max(10, parseInt(e.target.value) || 0))}
              className="mt-1.5 w-full bg-gray-900 border border-gray-800 uppercase rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-500 font-mono"
            />
            <p className="mt-1 text-[10px] text-indigo-400 leading-relaxed">
              *The absolute upper bound that sales cannot exceed (Logistic ceiling). Current max historical sales is ${Math.round(maxHistoricalSales)}.
            </p>
          </div>
        )}

        {/* Rate Modifier Slider */}
        <div>
          <div className="flex justify-between items-center text-xs">
            <span className="font-medium text-gray-300">Growth Rate Sensitivity</span>
            <span className="font-mono text-emerald-500 font-bold bg-emerald-500/10 px-1.5 py-0.5 rounded">
              {config.growthRateAdjust >= 0 ? "+" : ""}
              {Math.round(config.growthRateAdjust * 100)}%
            </span>
          </div>
          <input
            id="slider-growth-rate"
            type="range"
            min="-0.5"
            max="0.5"
            step="0.05"
            value={config.growthRateAdjust}
            onChange={(e) => updateParam("growthRateAdjust", parseFloat(e.target.value))}
            className="w-full accent-emerald-500 mt-2 h-1 bg-gray-850 rounded-lg cursor-pointer"
          />
          <div className="flex justify-between text-[10px] text-gray-500 px-1 mt-1">
            <span>-50% (Slowdown)</span>
            <span>Unadjusted</span>
            <span>+50% (Accelerated)</span>
          </div>
        </div>

        {/* Projection Horizon */}
        <div>
          <div className="flex justify-between items-center text-xs">
            <span className="font-medium text-gray-300">Future Horizon Projection</span>
            <span className="bg-gray-800/80 px-2 py-0.5 rounded text-gray-300 font-mono text-[11px]">
              {config.horizonDays} Days ({parseFloat((config.horizonDays / 30.4).toFixed(1))} Months)
            </span>
          </div>
          <div className="grid grid-cols-5 gap-1.5 mt-2">
            {[30, 90, 180, 365, 730].map((days) => (
              <button
                key={days}
                id={`btn-horizon-${days}`}
                onClick={() => updateParam("horizonDays", days)}
                className={`py-1 rounded text-xs transition-colors cursor-pointer border ${
                  config.horizonDays === days
                    ? "bg-emerald-600/15 border-emerald-500 text-emerald-400"
                    : "bg-gray-900/60 hover:bg-gray-900 border-gray-800 text-gray-400"
                }`}
              >
                {days === 365 ? "1 Yr" : days === 730 ? "2 Yrs" : `${days} d`}
              </button>
            ))}
          </div>
        </div>

        {/* Seasonality toggles */}
        <div className="pt-2 border-t border-gray-800/80 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-gray-400 uppercase tracking-wide">Seasonality Components</span>
            <span className="text-[10px] text-gray-500 font-mono">Additive Fourier style</span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="flex items-center gap-2.5 p-2 bg-gray-900/40 rounded-lg border border-gray-850 cursor-pointer hover:bg-gray-900/80">
              <input
                id="checkbox-weekly"
                type="checkbox"
                checked={config.weeklySeasonalityEnabled}
                onChange={(e) => updateParam("weeklySeasonalityEnabled", e.target.checked)}
                className="w-4 h-4 rounded accent-emerald-500 text-emerald-500"
              />
              <div className="text-left">
                <span className="block text-xs font-medium text-gray-200">Weekly Cycle</span>
                <span className="text-[10px] text-gray-500">Sats, Sundays</span>
              </div>
            </label>

            <label className="flex items-center gap-2.5 p-2 bg-gray-900/40 rounded-lg border border-gray-850 cursor-pointer hover:bg-gray-900/80">
              <input
                id="checkbox-yearly"
                type="checkbox"
                checked={config.yearlySeasonalityEnabled}
                onChange={(e) => updateParam("yearlySeasonalityEnabled", e.target.checked)}
                className="w-4 h-4 rounded accent-emerald-500 text-emerald-500"
              />
              <div className="text-left">
                <span className="block text-xs font-medium text-gray-200">Yearly Cycle</span>
                <span className="text-[10px] text-gray-500">Jan-Dec waves</span>
              </div>
            </label>
          </div>

          {/* Seasonality Strength */}
          {(config.weeklySeasonalityEnabled || config.yearlySeasonalityEnabled) && (
            <div>
              <div className="flex justify-between items-center text-xs">
                <span className="font-medium text-gray-300">Seasonality Amplitude Strength</span>
                <span className="font-mono text-gray-400">
                  {config.seasonalityStrength.toFixed(1)}x
                </span>
              </div>
              <input
                id="slider-seasonality-strength"
                type="range"
                min="0"
                max="2"
                step="0.1"
                value={config.seasonalityStrength}
                onChange={(e) => updateParam("seasonalityStrength", parseFloat(e.target.value))}
                className="w-full accent-emerald-500 mt-2 h-1 bg-gray-800 rounded-lg cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-gray-500 mt-0.5">
                <span>Damped (Flat)</span>
                <span>Balanced</span>
                <span>Amplified (Wilder swings)</span>
              </div>
            </div>
          )}
        </div>

        {/* Confidence Interval Width */}
        <div className="pt-2 border-t border-gray-800/80">
          <label className="block text-xs font-medium text-gray-300">
            Uncertainty Interval Width (Confidence Limits)
          </label>
          <div className="grid grid-cols-2 gap-2 mt-1.5">
            {([80, 95] as const).map((w) => (
              <button
                key={w}
                id={`btn-conf-${w}`}
                type="button"
                onClick={() => updateParam("confidenceIntervalWidth", w)}
                className={`py-1.5 text-xs font-medium rounded-lg border transition-all cursor-pointer ${
                  config.confidenceIntervalWidth === w
                    ? "border-emerald-500 bg-emerald-500/10 text-emerald-400"
                    : "border-gray-800 bg-gray-900/40 text-gray-400 hover:text-gray-200"
                }`}
              >
                {w}% Confidence Limits ({w === 80 ? "1.28σ width" : "1.96σ width"})
              </button>
            ))}
          </div>
          <p className="mt-1 text-[11px] text-gray-500 leading-relaxed font-sans">
            Shades upper/lower forecast boundaries based on historical standard deviation. Fans out wider in future.
          </p>
        </div>
      </div>      {/* Promotions & Holidays Block */}
      <div className="space-y-3">
        <div>
          <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-widest flex items-center gap-1.5">
            <Calendar className="w-4 h-4 text-emerald-500" />
            <span>3. Event Multipliers (Holidays)</span>
          </h3>
          <p className="text-[11px] text-gray-500 mt-0.5">
            Simulate promotions, peak consumer spikes, or temporary storefront supply delays.
          </p>
        </div>

        {/* List of active holidays */}
        {config.holidays.length > 0 ? (
          <div className="grid gap-2 sm:grid-cols-3">
            {config.holidays.map((h) => (
              <div
                key={h.id}
                id={`holiday-tag-${h.id}`}
                className="group relative p-2.5 rounded-lg bg-gray-950 border border-gray-800 flex flex-col justify-between"
              >
                <div>
                  <h4 className="text-xs font-semibold text-gray-200 truncate pr-5">{h.name}</h4>
                  <p className="text-[10px] text-gray-500 font-mono mt-0.5">Cycles: Monthly {h.date}</p>
                </div>
                <div className="mt-2 flex items-center justify-between">
                  <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded font-semibold ${
                    h.multiplier >= 1.25 ? "bg-emerald-500/10 text-emerald-400" : h.multiplier < 0.9 ? "bg-rose-500/10 text-rose-400" : "bg-blue-500/10 text-blue-400"
                  }`}>
                    {h.multiplier >= 1.0 ? `+${Math.round((h.multiplier - 1) * 100)}% Bump` : `${Math.round((1 - h.multiplier) * -100)}% Drop`}
                  </span>
                  <span className="text-[10px] text-gray-400 font-mono">({h.multiplier.toFixed(2)}x)</span>
                </div>
                <button
                  type="button"
                  id={`btn-delete-holiday-${h.id}`}
                  onClick={() => handleRemoveHoliday(h.id)}
                  className="absolute top-1.5 right-1.5 p-0.5 text-gray-500 hover:text-rose-400 rounded hover:bg-gray-900 cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-3 bg-gray-950/20 border border-dashed border-gray-800 rounded-xl text-center text-xs text-gray-500">
            No custom promotional holidays mapped. Add a campaign below!
          </div>
        )}

        {/* Add Holiday Form */}
        <form onSubmit={handleAddHoliday} className="p-3 bg-[#111114] rounded-xl border border-[#27272a] gap-2 flex flex-col sm:flex-row sm:items-end">
          <div className="flex-1 space-y-1">
            <span className="block text-[10px] font-medium text-[#a1a1aa]">Promotion Name</span>
            <input
              id="input-new-holiday-name"
              type="text"
              required
              placeholder="e.g., Cyber Monday Campaign"
              value={newHolidayName}
              onChange={(e) => setNewHolidayName(e.target.value)}
              className="w-full bg-gray-900 text-xs px-2.5 py-1.5 rounded-lg border border-[#27272a] text-white focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div className="w-24 space-y-1">
            <span className="block text-[10px] font-medium text-[#a1a1aa]">Date (MM-DD)</span>
            <input
              id="input-new-holiday-date"
              type="text"
              required
              placeholder="11-28"
              value={newHolidayDate}
              onChange={(e) => setNewHolidayDate(e.target.value)}
              className="w-full bg-gray-900 text-xs px-2.5 py-1.5 rounded-lg border border-[#27272a] text-white focus:outline-none focus:border-emerald-500 font-mono"
            />
          </div>

          <div className="w-32 space-y-1">
            <span className="block text-[10px] font-medium text-[#a1a1aa]">Revenue Multiplier</span>
            <select
              id="select-new-holiday-multiplier"
              value={newHolidayMult}
              onChange={(e) => setNewHolidayMult(parseFloat(e.target.value))}
              className="w-full bg-gray-900 text-xs px-2.5 py-1.5 rounded-lg border border-[#27272a] text-white focus:outline-none focus:border-emerald-500 font-mono"
            >
              <option value="1.8">1.80x (+80% Mega Strike)</option>
              <option value="1.5">1.50x (+50% High Bump)</option>
              <option value="1.25">1.25x (+25% Safe Bump)</option>
              <option value="1.1">1.10x (+10% Weak Bump)</option>
              <option value="0.9">0.90x (-10% Falloff)</option>
              <option value="0.7">0.70x (-30% Low Dip)</option>
              <option value="0.5">0.50x (-50% Market Freeze)</option>
            </select>
          </div>

          <button
            type="submit"
            id="btn-add-holiday-submit"
            className="bg-emerald-600 hover:bg-emerald-500 text-black p-2 px-3 rounded-lg font-semibold text-xs flex items-center justify-center gap-1 shrink-0 cursor-pointer h-[34px] transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Map Campaign</span>
          </button>
        </form>
      </div>
    </div>
  );
}
