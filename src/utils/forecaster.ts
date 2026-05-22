import { SalesRecord, ForecastConfig, MetricResults, GrowthType, CustomHoliday, DatasetChoice } from "../types";

// Master helper to perform linear regression
function fitLinearRegression(xs: number[], ys: number[]): { slope: number; intercept: number } {
  const n = xs.length;
  if (n === 0) return { slope: 0, intercept: 0 };

  let sumX = 0, sumY = 0, sumXY = 0, sumXX = 0;
  for (let i = 0; i < n; i++) {
    sumX += xs[i];
    sumY += ys[i];
    sumXY += xs[i] * ys[i];
    sumXX += xs[i] * xs[i];
  }

  const denominator = n * sumXX - sumX * sumX;
  if (Math.abs(denominator) < 1e-9) {
    return { slope: 0, intercept: ys[0] || 0 };
  }

  const slope = (n * sumXY - sumX * sumY) / denominator;
  const intercept = (sumY - slope * sumX) / n;
  return { slope, intercept };
}

// Convert MM-DD structure to Date lookup
function isSameMonthDay(dateStr: string, holidayMMDD: string): boolean {
  // dateStr is YYYY-MM-DD, holidayMMDD is MM-DD
  const parts = dateStr.split("-");
  if (parts.length < 3) return false;
  const mmdd = `${parts[1]}-${parts[2]}`;
  return mmdd === holidayMMDD;
}

export function runForecast(
  history: SalesRecord[],
  config: ForecastConfig
): {
  combined: SalesRecord[];
  metrics: MetricResults;
} {
  if (history.length === 0) {
    return { combined: [], metrics: { mae: 0, rmse: 0, mape: 0, historyCount: 0 } };
  }

  // 1. Sort history chronologically
  const sortedHistory = [...history].map(item => ({
    ...item,
    sales: Math.max(0, item.sales),
    isForecast: false,
  })).sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  const dFirst = new Date(sortedHistory[0].date);
  const dLast = new Date(sortedHistory[sortedHistory.length - 1].date);

  // Helper to convert date to serial day index
  const getDayIndex = (dateStr: string): number => {
    const d = new Date(dateStr);
    const msDiff = d.getTime() - dFirst.getTime();
    return Math.round(msDiff / (1000 * 60 * 60 * 24));
  };

  // Convert all historical records to day units
  const historicalX = sortedHistory.map(item => getDayIndex(item.date));
  const historicalY = sortedHistory.map(item => item.sales);
  const N = sortedHistory.length;

  // 2. Trend Fitting
  let trendSlope = 0;
  let trendIntercept = 0;
  let expA = 1;
  let expB = 0;

  // Fitting logistic bounds
  let logSlope = 0;
  let logIntercept = 0;
  const capacity = Math.max(config.carryingCapacity, Math.max(...historicalY) * 1.1);

  if (config.growth === "linear") {
    const res = fitLinearRegression(historicalX, historicalY);
    // User rate modifier
    trendSlope = res.slope * (1 + config.growthRateAdjust);
    trendIntercept = res.intercept;
  } else if (config.growth === "exponential") {
    // ln(y) = ln(A) + B*x
    // Avoid zeroes by replacing with small number
    const lnY = historicalY.map(y => Math.log(y <= 0 ? 0.01 : y));
    const res = fitLinearRegression(historicalX, lnY);
    expB = res.slope * (1 + config.growthRateAdjust);
    expA = Math.exp(res.intercept);
  } else if (config.growth === "logistic") {
    // ln( y / (C - y) ) = m*t + c
    const logitY = historicalY.map(y => {
      const clampedY = Math.min(capacity - 1e-4, Math.max(1e-4, y));
      return Math.log(clampedY / (capacity - clampedY));
    });
    const res = fitLinearRegression(historicalX, logitY);
    logSlope = res.slope * (1 + config.growthRateAdjust);
    logIntercept = res.intercept;
  }

  // Trend evaluator at a given day index
  const getTrendVal = (x: number): number => {
    if (config.growth === "linear") {
      return Math.max(0, trendSlope * x + trendIntercept);
    } else if (config.growth === "exponential") {
      const val = expA * Math.exp(expB * x);
      // Safety clamp
      return isNaN(val) || !isFinite(val) ? 0 : val;
    } else {
      // logistic: y = C / (1 + exp(-(m*x + c)))
      const exponent = logSlope * x + logIntercept;
      const denom = 1 + Math.exp(-exponent);
      return capacity / denom;
    }
  };

  // 3. Compute Seasonality from Historical Residuals
  // Residual = Actual - Trend - Holiday (multiplier subtraction)
  // We first perform a broad pass to calculate trend and holiday values, then extract residuals.
  const baseResiduals: number[] = [];
  for (let i = 0; i < N; i++) {
    const item = sortedHistory[i];
    const x = historicalX[i];
    const tr = getTrendVal(x);

    // Holiday impact on history
    let holidayFac = 1.0;
    for (const hol of config.holidays) {
      if (isSameMonthDay(item.date, hol.date)) {
        holidayFac *= hol.multiplier;
      }
    }
    const holidayOffset = tr * (holidayFac - 1);
    const residual = item.sales - tr - holidayOffset;
    baseResiduals.push(residual);
  }

  // Weekly seasonal index extraction
  const weeklyAverages = Array(7).fill(0);
  const weeklyCounts = Array(7).fill(0);
  for (let i = 0; i < N; i++) {
    const item = sortedHistory[i];
    const dayOfWeek = new Date(item.date).getDay(); // Sunday=0, Monday=1...
    weeklyAverages[dayOfWeek] += baseResiduals[i];
    weeklyCounts[dayOfWeek]++;
  }

  let finalWeeklyProfile = Array(7).fill(0);
  if (config.weeklySeasonalityEnabled) {
    const rawWeekly = weeklyCounts.map((cnt, day) => (cnt > 0 ? weeklyAverages[day] / cnt : 0));
    const avgWeeklySum = rawWeekly.reduce((a, b) => a + b, 0) / 7;
    finalWeeklyProfile = rawWeekly.map(val => (val - avgWeeklySum) * config.seasonalityStrength);
  }

  // Yearly seasonal index extraction (monthly-level residuals)
  const monthlyAverages = Array(12).fill(0);
  const monthlyCounts = Array(12).fill(0);
  for (let i = 0; i < N; i++) {
    const item = sortedHistory[i];
    const month = new Date(item.date).getMonth(); // Jan=0...
    monthlyAverages[month] += baseResiduals[i];
    monthlyCounts[month]++;
  }

  let finalYearlyProfile = Array(12).fill(0);
  if (config.yearlySeasonalityEnabled) {
    const rawMonthly = monthlyCounts.map((cnt, mon) => (cnt > 0 ? monthlyAverages[mon] / cnt : 0));
    const avgMonthlySum = rawMonthly.reduce((a, b) => a + b, 0) / 12;
    // We smooth it slightly to fit a yearly curve
    finalYearlyProfile = rawMonthly.map(val => (val - avgMonthlySum) * config.seasonalityStrength);
  }

  // Helper to interpolate monthly profile to specific day of year
  const getYearlySeasonalityValue = (dateStr: string): number => {
    if (!config.yearlySeasonalityEnabled) return 0;
    const d = new Date(dateStr);
    const month = d.getMonth();
    const day = d.getDate();
    const daysInMonth = new Date(d.getFullYear(), month + 1, 0).getDate();

    // Linearly interpolate between current month and next month for smoothness
    const currentMonthVal = finalYearlyProfile[month];
    const nextMonth = (month + 1) % 12;
    const nextMonthVal = finalYearlyProfile[nextMonth];

    const weightNext = day / daysInMonth;
    return (1 - weightNext) * currentMonthVal + weightNext * nextMonthVal;
  };

  const getWeeklySeasonalityValue = (dateStr: string): number => {
    if (!config.weeklySeasonalityEnabled) return 0;
    const day = new Date(dateStr).getDay();
    return finalWeeklyProfile[day];
  };

  // 4. Calculate Historical Residual Standard Deviation (representing forecast uncertainty / noise)
  const fittedHistory: SalesRecord[] = [];
  let absoluteErrorSum = 0;
  let squaredErrorSum = 0;
  let percentageErrorSum = 0;
  let validErrorCount = 0;

  for (let i = 0; i < N; i++) {
    const item = sortedHistory[i];
    const x = historicalX[i];
    const tr = getTrendVal(x);
    const wk = getWeeklySeasonalityValue(item.date);
    const yr = getYearlySeasonalityValue(item.date);

    // Holidays
    let holidayFac = 1.0;
    for (const hol of config.holidays) {
      if (isSameMonthDay(item.date, hol.date)) {
        holidayFac *= hol.multiplier;
      }
    }
    const holVal = tr * (holidayFac - 1);

    const fitVal = Math.max(0, tr + wk + yr + holVal);

    // Performance metrics calculation
    const error = item.sales - fitVal;
    absoluteErrorSum += Math.abs(error);
    squaredErrorSum += error * error;
    if (item.sales > 1e-3) {
      percentageErrorSum += Math.abs(error) / item.sales;
      validErrorCount++;
    }

    fittedHistory.push({
      ...item,
      isForecast: false,
      trend: parseFloat(tr.toFixed(2)),
      weeklySeasonality: parseFloat(wk.toFixed(2)),
      yearlySeasonality: parseFloat(yr.toFixed(2)),
      holidayEffect: parseFloat(holVal.toFixed(2)),
    });
  }

  // Calculate standard deviation of historical residuals
  const mse = squaredErrorSum / (N || 1);
  const stdDev = Math.sqrt(mse);

  // Confidence Interval scaling (80% CI -> 1.28 z-score, 95% -> 1.96)
  const zScore = config.confidenceIntervalWidth === 80 ? 1.282 : 1.96;

  // Add confidence bounds to history (static bounds derived from overall dataset fitting standard deviation)
  const finalHistory = fittedHistory.map(item => {
    const yHat = item.sales; // for actual list values, we show actual sales, but populate upper/lower based on the fitted bounds
    const fittedVal = (item.trend || 0) + (item.weeklySeasonality || 0) + (item.yearlySeasonality || 0) + (item.holidayEffect || 0);
    const lower = Math.max(0, fittedVal - zScore * stdDev);
    const upper = fittedVal + zScore * stdDev;

    return {
      ...item,
      salesLower: parseFloat(lower.toFixed(2)),
      salesUpper: parseFloat(upper.toFixed(2)),
    };
  });

  // Calculate Metrics results object
  const metrics: MetricResults = {
    mae: parseFloat((absoluteErrorSum / Math.max(1, N)).toFixed(2)),
    rmse: parseFloat(Math.sqrt(mse).toFixed(2)),
    mape: parseFloat(((percentageErrorSum / Math.max(1, validErrorCount)) * 100).toFixed(2)),
    historyCount: N,
  };

  // 5. Build Future Horizons Predictions
  const predictions: SalesRecord[] = [];
  const oneDay = 24 * 60 * 60 * 1000;

  for (let i = 1; i <= config.horizonDays; i++) {
    const nextDate = new Date(dLast.getTime() + i * oneDay);
    const nextDateStr = nextDate.toISOString().split("T")[0];

    const x = getDayIndex(nextDateStr);
    const tr = getTrendVal(x);
    const wk = getWeeklySeasonalityValue(nextDateStr);
    const yr = getYearlySeasonalityValue(nextDateStr);

    // Holidays multiplier overlay
    let holidayFac = 1.0;
    for (const hol of config.holidays) {
      if (isSameMonthDay(nextDateStr, hol.date)) {
        holidayFac *= hol.multiplier;
      }
    }
    const holVal = tr * (holidayFac - 1);

    const projectedY = Math.max(0, tr + wk + yr + holVal);

    // Confidence interval expands as we project further into the future
    // Uncertainity growth rate: adds 30% width per year forecasted
    const forecastUncertaintyMult = 1.0 + 0.35 * (i / 365.0);
    const currentStdDev = stdDev * forecastUncertaintyMult;
    const lower = Math.max(0, projectedY - zScore * currentStdDev);
    const upper = projectedY + zScore * currentStdDev;

    predictions.push({
      date: nextDateStr,
      sales: parseFloat(projectedY.toFixed(2)),
      isForecast: true,
      salesLower: parseFloat(lower.toFixed(2)),
      salesUpper: parseFloat(upper.toFixed(2)),
      trend: parseFloat(tr.toFixed(2)),
      weeklySeasonality: parseFloat(wk.toFixed(2)),
      yearlySeasonality: parseFloat(yr.toFixed(2)),
      holidayEffect: parseFloat(holVal.toFixed(2)),
    });
  }

  return {
    combined: [...finalHistory, ...predictions],
    metrics,
  };
}

// Generate pre-loaded mock datasets with high realism
export function getDemoDatasets(): DatasetChoice[] {
  const finalDemo: DatasetChoice[] = [];
  const baseDate = new Date("2024-01-01");

  // Format Helper
  const generateDateStr = (daysAgo: number): string => {
    const d = new Date(baseDate.getTime() + daysAgo * 24 * 60 * 60 * 1000);
    return d.toISOString().split("T")[0];
  };

  // 1. Retail Shop (Weekly cyclicality, post-holidays drop, huge Dec surge)
  const retailRecords: SalesRecord[] = [];
  let baseRetail = 1200;
  for (let d = 0; d < 500; d++) {
    const dateStr = generateDateStr(d);
    const dObj = new Date(dateStr);
    const dayOfWeek = dObj.getDay();
    const month = dObj.getMonth();

    // 0.25% linear growth weekly
    const trend = baseRetail + d * 0.9;

    // Weekly Seasonality (surge on Fri=5, Sat=6, heavy drop on Sun=0)
    let dMult = 1.0;
    if (dayOfWeek === 5) dMult = 1.25;
    else if (dayOfWeek === 6) dMult = 1.45;
    else if (dayOfWeek === 0) dMult = 0.85;
    else dMult = 0.95;

    // Yearly seasonality
    // Dec (Month 11) is 1.6x, Jan (Month 0) is 0.7x, July is mid 1.05x
    let mMult = 1.0;
    if (month === 11) mMult = 1.55; // Christmas rush
    else if (month === 0) mMult = 0.70; // post-holiday freeze
    else if (month === 1) mMult = 0.80;
    else if (month === 5 || month === 6) mMult = 1.10; // Summer bump

    // Noise
    const noise = (Math.random() - 0.5) * 80;

    const value = Math.max(0, trend * dMult * mMult + noise);
    retailRecords.push({ date: dateStr, sales: parseFloat(value.toFixed(2)) });
  }

  // 2. SaaS Subscription Platform (Compounding growth, mid-month billing cycles, low holiday seasonality)
  const saasRecords: SalesRecord[] = [];
  for (let d = 0; d < 500; d++) {
    const dateStr = generateDateStr(d);
    const dObj = new Date(dateStr);
    const day = dObj.getDate();

    // Compounding exponential base growth
    const trend = 3000 * Math.exp(d * 0.0016); // compound

    // Weekly seasonality is narrow - steady weekdays, slightly slow weekends
    const dayOfWeek = dObj.getDay();
    const dMult = (dayOfWeek === 0 || dayOfWeek === 6) ? 0.92 : 1.03;

    // Monthly billing spikes (days 1, 15, and 30)
    let spike = 1.0;
    if (day === 1 || day === 15 || day === 28) {
      spike = 1.22;
    }

    const noise = (Math.random() - 0.5) * 150;
    const value = Math.max(0, trend * dMult * spike + noise);

    saasRecords.push({ date: dateStr, sales: parseFloat(value.toFixed(2)) });
  }

  // 3. Summer Ice Cream Parlor (Incredible Yearly seasonality, weather fluctuation drops)
  const iceCreamRecords: SalesRecord[] = [];
  for (let d = 0; d < 500; d++) {
    const dateStr = generateDateStr(d);
    const dObj = new Date(dateStr);
    const month = dObj.getMonth();
    const dayOfWeek = dObj.getDay();

    // Stable linear growth but high amplitude yearly seasonality
    const trend = 600 + d * 0.45;

    // Huge weekend surge (Saturdays & Sundays)
    const dMult = (dayOfWeek === 6 || dayOfWeek === 0) ? 1.50 : 0.80;

    // Yearly seasonality (Summer June/July/Aug peaked, Dec/Jan bottom)
    // June=5, July=6, Aug=7
    let mMult = 0.25; // winter default
    if (month >= 4 && month <= 7) {
      mMult = 1.80 + (month === 6 ? 0.4 : 0); // summer heat wave
    } else if (month === 3 || month === 8) {
      mMult = 1.0; // Spring/Fall mild
    } else if (month === 11 || month === 0) {
      mMult = 0.15; // freezing cold
    }

    const noise = (Math.random() - 0.5) * 50;
    const value = Math.max(0, trend * dMult * mMult + noise);

    iceCreamRecords.push({ date: dateStr, sales: parseFloat(value.toFixed(2)) });
  }

  // 4. Boutique Cafe (Humblest, organic growth, heavy weekends, steady state)
  const cafeRecords: SalesRecord[] = [];
  for (let d = 0; d < 500; d++) {
    const dateStr = generateDateStr(d);
    const dObj = new Date(dateStr);
    const dayOfWeek = dObj.getDay();

    // Slower organic linear rise
    const trend = 450 + d * 0.2;

    // Strong weekday vs weekend split
    const dMult = (dayOfWeek === 6 || dayOfWeek === 0) ? 1.40 : 0.85;

    // Slight drop during summer months (vacations)
    const month = dObj.getMonth();
    const mMult = (month === 6 || month === 7) ? 0.90 : 1.02;

    const noise = (Math.random() - 0.5) * 35;
    const value = Math.max(0, trend * dMult * mMult + noise);

    cafeRecords.push({ date: dateStr, sales: parseFloat(value.toFixed(2)) });
  }

  finalDemo.push({
    id: "retail",
    name: "Classic Retail Multi-Store",
    genre: "Retail Services",
    description: "Features high weekend cyclicality, large December holiday surges, and distinct post-New Year winter valleys. Perfect for testing promotion overlays.",
    durationYears: 1.4,
    records: retailRecords,
  });

  finalDemo.push({
    id: "saas",
    name: "Global Cloud SaaS Platform",
    genre: "Software-as-a-Service",
    description: "Demonstrates compound exponential expansion with regular mid-month subscription renewals and very low sensitivity to standard weekly seasonal patterns.",
    durationYears: 1.4,
    records: saasRecords,
  });

  finalDemo.push({
    id: "icecream",
    name: "Alpine Resort Ice Cream Parlor",
    genre: "Dining & Tourism",
    description: "Features extreme yearly seasonal swings, with peak summer demand exceeding winter levels by more than 10x, amplified by heavy Saturday/Sunday tourism surges.",
    durationYears: 1.4,
    records: iceCreamRecords,
  });

  finalDemo.push({
    id: "cafe",
    name: "Urban Boutique Cafe Bar",
    genre: "Food & Beverage",
    description: "A steady-state dataset featuring modest linear growth, highly stable weekdays, and regular weekend brunch crowds. High predictability rating.",
    durationYears: 1.4,
    records: cafeRecords,
  });

  return finalDemo;
}
