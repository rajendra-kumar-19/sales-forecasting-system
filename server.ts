import express from "express";
import path from "path";
import dotenv from "dotenv";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";

// Load local secrets if present
dotenv.config();

const app = express();
const PORT = 3000;

// Middleware for parsing JSON
app.use(express.json({ limit: "15mb" }));

// Initialize Gemini Client safely
// Keep instance lazy or handle missing API keys gracefully to avoid container crashes
let aiInstance: GoogleGenAI | null = null;
function getGeminiClient(): GoogleGenAI {
  if (!aiInstance) {
    const key = process.env.GEMINI_API_KEY;
    if (!key) {
      // Return dummy/fallback client or throw clear runtime warning to keep server running
      console.warn("WARNING: GEMINI_API_KEY is not defined in the environment secrets.");
    }
    aiInstance = new GoogleGenAI({
      apiKey: key || "MOCK_KEY_FOR_STANDALONE",
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
  return aiInstance;
}

// API Endpoints
app.post("/api/forecast/analyze", async (req, res) => {
  try {
    const { historyMetrics, forecastPeaksValleys, config, domainGenre, dataSummary } = req.body;

    if (!process.env.GEMINI_API_KEY) {
      return res.status(200).json({
        error: "GEMINI_API_KEY_MISSING",
        message: "Gemini API key is not configured. To enable full CFO intelligence analysis, please write your key in the Secrets Panel in the AI Studio Settings drawer.",
        fallbackReport: {
          executiveSummary: "Demo System Executive Summary: Sales projections suggest positive growth patterns over the chosen horizon. Seasonal weekend rushes remain primary drivers of near-term volume. Please configure the GEMINI_API_KEY in the application settings to receive full strategic intelligence playbooks.",
          historicalInsights: [
            { finding: "Configured Seasonality", description: `Model estimated highly stable ${config.weeklySeasonalityEnabled ? 'weekly' : 'disabled'} and ${config.yearlySeasonalityEnabled ? 'yearly' : 'disabled'} patterns based on historic data.`, criticality: "medium" },
            { finding: "Prediction Accuracy", description: `Historic fitting shows MAE of $${historyMetrics?.mae || 'N/A'}. This signals model forecasts are ready for high-level resource planning.`, criticality: "low" }
          ],
          forecastObservations: [
            { period: "Horizon Forecast Peak", peakSalesPotential: forecastPeaksValleys?.peakVal || 1200, valleyRisk: forecastPeaksValleys?.valleyVal || 400, strategicDirective: "Align promotional campaigns and adjust staff schedules to capitalize on peak dates." }
          ],
          operationalDirectives: {
            inventoryLevel: "Maintain active buffer rates of 1.2x above average daily forecasts during standard windows.",
            staffingStrategy: "Allocate additional peak shift members to cover Saturday-Sunday spikes.",
            marketingSpendAllocation: "Increase digital campaign spend three days in advance of holidays/peak intervals."
          },
          scenarios: {
            conservative: "Postpone aggressive physical expansions. Funnel current surpluses towards high-margin base services and cash reserves.",
            balanced: "Execute moderate marketing bumps. Match inventory buffers to standard seasonal peaks.",
            aggressive: "Lease additional inventory spaces and scale up advertising to maximize expected high-volume windows."
          }
        }
      });
    }

    const ai = getGeminiClient();

    const systemPrompt = `You are an elite Chief Financial Officer (CFO) and Lead Business Intelligence Forecaster.
Analyze the provided sales data metrics, time-series forecasting configuration, and statistical results.
Your response MUST be formatted strictly according to the requested JSON schema.
Ensure your insights are highly factual, human, tactical, and contextually specific to the business type (${domainGenre}). Avoid generic filler phrases.`;

    const userPrompt = `Generate a comprehensive business strategy and forecasting report based on these model records:
- **Business Category**: ${domainGenre}
- **Historical Quality Metrics**:
  - Training Count: ${historyMetrics?.historyCount} records
  - Mean Absolute Error (MAE): $${historyMetrics?.mae}
  - Mean Absolute Percentage Error (MAPE): ${historyMetrics?.mape}%
- **Forecaster Model Configurations**:
  - Growth Trend Type: ${config?.growth} (Adjust Rate: ${config?.growthRateAdjust * 100}%)
  - Horizon Selected: ${config?.horizonDays} Days
  - Weekly cycle active: ${config?.weeklySeasonalityEnabled}
  - Yearly cycle active: ${config?.yearlySeasonalityEnabled}
  - Promotion Holiday count: ${config?.holidays?.length || 0} items
- **Data Insights Overview**:
  - Historic Average Sales: $${dataSummary?.avgSales || 'N/A'} (Min: $${dataSummary?.minSales}, Max: $${dataSummary?.maxSales})
  - Forecast Peaks Estimated: Peak projected at $${forecastPeaksValleys?.peakVal} on ${forecastPeaksValleys?.peakDate}, with a seasonal valley of $${forecastPeaksValleys?.valleyVal} on ${forecastPeaksValleys?.valleyDate}.

Generate the full Report using the schema. Maintain strong business acumen, recommending granular, actionable actions for operational directives and scenarios planning.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: userPrompt,
      config: {
        systemInstruction: systemPrompt,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            executiveSummary: {
              type: Type.STRING,
              description: "High-level visual summary describing the overall financial trajectory and top-priority strategic advice."
            },
            historicalInsights: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  finding: { type: Type.STRING, description: "A short professional title for the historical anomaly or pattern identified (e.g., 'Winter Hibernation Risk', 'Weekend Volume Amplification')." },
                  description: { type: Type.STRING, description: "Detailed empirical explanation of the trend." },
                  criticality: { type: Type.STRING, description: "Can be 'high', 'medium', or 'low'." }
                },
                required: ["finding", "description", "criticality"]
              },
              description: "List of 2-3 specific insights extracted from historical performance fits and residuals."
            },
            forecastObservations: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  period: { type: Type.STRING, description: "Seasonal interval, peak window, or forecast stage." },
                  peakSalesPotential: { type: Type.NUMBER, description: "Estimated peak Sales during this stretch." },
                  valleyRisk: { type: Type.NUMBER, description: "Estimated lowest sales risk boundary." },
                  strategicDirective: { type: Type.STRING, description: "Concrete high-level directive to capitalize on this peak or defend against this valley." }
                },
                required: ["period", "peakSalesPotential", "valleyRisk", "strategicDirective"]
              },
              description: "Major temporal milestones or peaks/valleys in the forecasted future horizon."
            },
            operationalDirectives: {
              type: Type.OBJECT,
              properties: {
                inventoryLevel: { type: Type.STRING, description: "Tactical guidelines for stocking, manufacturing capacity, or infrastructure prep." },
                staffingStrategy: { type: Type.STRING, description: "Labor allocation, scheduling adjustments, or contractor reserves rules." },
                marketingSpendAllocation: { type: Type.STRING, description: "Digital ad optimization, discount timings, or user acquisition tactics." }
              },
              required: ["inventoryLevel", "staffingStrategy", "marketingSpendAllocation"],
              description: "Core operational department playbooks."
            },
            scenarios: {
              type: Type.OBJECT,
              properties: {
                conservative: { type: Type.STRING, description: "Action draft if demand takes a downturn (tight cash reserves plan, lower safety benchmarks)." },
                balanced: { type: Type.STRING, description: "Best-estimate execution plan aligning with standard forecast." },
                aggressive: { type: Type.STRING, description: "Aggressive investment plan to maximize absolute gains if demand over-performs." }
              },
              required: ["conservative", "balanced", "aggressive"],
              description: "Pivot playbooks for alternative business climates."
            }
          },
          required: ["executiveSummary", "historicalInsights", "forecastObservations", "operationalDirectives", "scenarios"]
        }
      }
    });

    const parsedData = JSON.parse(response.text || "{}");
    res.json({ report: parsedData });
  } catch (err: any) {
    console.error("Gemini Forecast Analyst Express route error:", err);
    res.status(500).json({ error: "API_ERROR", message: err.message || "Failed to process forecast analysis." });
  }
});

// Serve frontend with Vite integration
async function setupViteMiddleware() {
  if (process.env.NODE_ENV !== "production") {
    console.log("Starting server in DEVELOPMENT mode with Vite live routing...");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    console.log("Serving server in PRODUCTION mode with static assets...");
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Sales Forecasting Server successfully running on http://localhost:${PORT}`);
  });
}

setupViteMiddleware().catch((error) => {
  console.error("Vite setup middleware crashed:", error);
});
