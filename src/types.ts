export interface SalesRecord {
  date: string; // YYYY-MM-DD
  sales: number;
  isForecast?: boolean;
  salesLower?: number; // Prophet-style bounds
  salesUpper?: number;
  trend?: number;
  weeklySeasonality?: number;
  yearlySeasonality?: number;
  holidayEffect?: number;
}

export type GrowthType = "linear" | "logistic" | "exponential";

export interface CustomHoliday {
  id: string;
  name: string;
  date: string; // MM-DD
  multiplier: number; // e.g. 1.25 for +25%, 0.80 for -20%
}

export interface ForecastConfig {
  growth: GrowthType;
  carryingCapacity: number; // For logistic growth (max ceiling)
  growthRateAdjust: number; // Sensitivity adjustment (-50% to +50%)
  horizonDays: number; // 30, 90, 180, 365, 730
  weeklySeasonalityEnabled: boolean;
  yearlySeasonalityEnabled: boolean;
  seasonalityStrength: number; // multiplier for seasonality magnitude (0 to 2)
  confidenceIntervalWidth: number; // percentage confidence e.g. 80 or 95
  holidays: CustomHoliday[];
}

export interface MetricResults {
  mae: number;   // Mean Absolute Error
  rmse: number;  // Root Mean Squared Error
  mape: number;  // Mean Absolute Percentage Error
  historyCount: number;
}

export interface AiStrategyReport {
  executiveSummary: string;
  historicalInsights: Array<{
    finding: string;
    description: string;
    criticality: "high" | "medium" | "low";
  }>;
  forecastObservations: Array<{
    period: string;
    peakSalesPotential: number;
    valleyRisk: number;
    strategicDirective: string;
  }>;
  operationalDirectives: {
    inventoryLevel: string;
    staffingStrategy: string;
    marketingSpendAllocation: string;
  };
  scenarios: {
    conservative: string;
    balanced: string;
    aggressive: string;
  };
}

export interface DatasetChoice {
  id: string;
  name: string;
  genre: string;
  description: string;
  durationYears: number;
  records: SalesRecord[];
}
