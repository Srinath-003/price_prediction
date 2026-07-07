import express from "express";
import cors from "cors";
import path from "path";
import { fileURLToPath } from "url";
import { linearRegressionForecast } from "./regression.js";
import { getDatasetSubCategories, trainFromDataset } from "./datasetModel.js";

const app = express();
const PORT = process.env.PORT || 5000;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATASET_PATH = path.join(__dirname, "dataset.csv");

app.use(cors());
app.use(express.json());

app.get("/api/health", (_, res) => {
  res.json({ status: "ok", service: "sales-forecast-backend" });
});

app.get("/api/sub-categories", (_, res) => {
  try {
    const subCategories = getDatasetSubCategories(DATASET_PATH);
    res.json({ subCategories });
  } catch (error) {
    res.status(400).json({ error: error.message || "Failed to load sub-categories." });
  }
});

app.post("/api/forecast", (req, res) => {
  try {
    const subCategory = String(req.body?.subCategory || "").trim();
    if (!subCategory) {
      throw new Error("Please provide a sub-category.");
    }

    const monthsInput = Number(req.body?.monthsAhead ?? req.body?.months);
    const monthsAhead = Number.isFinite(monthsInput) ? Math.max(1, Math.min(60, monthsInput)) : 7;

    const trainedResult = trainFromDataset(DATASET_PATH, monthsAhead, subCategory);
    res.json(trainedResult);
  } catch (error) {
    res.status(400).json({ error: error.message || "Invalid request payload." });
  }
});

app.post("/api/forecast-manual", (req, res) => {
  try {
    const history = req.body?.priceHistory;
    if (!Array.isArray(history) || history.length < 2) {
      throw new Error("Please provide at least 2 manual price values.");
    }

    const priceHistory = history.map((value) => Number(value));
    priceHistory.forEach((value, index) => {
      if (!Number.isFinite(value) || value < 0) {
        throw new Error(`Manual price at index ${index} is invalid.`);
      }
    });

    const monthsInput = Number(req.body?.monthsAhead ?? req.body?.months);
    const monthsAhead = Number.isFinite(monthsInput) ? Math.max(1, Math.min(60, monthsInput)) : 7;

    const model = linearRegressionForecast(priceHistory, monthsAhead);
    const forecastRows = model.forecast.map((predictedItemPrice, index) => ({
      label: String(index + 1),
      monthAhead: index + 1,
      predictedItemPrice
    }));

    res.json({
      message: "Manual item price forecast generated successfully.",
      runType: "manual",
      source: "manual-input",
      metric: "manual_item_price",
      forecastMonths: monthsAhead,
      modelSummary: {
        algorithm: model.model,
        equation: model.equation,
        slope: model.slope,
        intercept: model.intercept
      },
      inputDetails: {
        historicalDataPoints: priceHistory.length
      },
      datasetDetails: null,
      forecastRows,
      forecast: model.forecast
    });
  } catch (error) {
    res.status(400).json({ error: error.message || "Invalid request payload." });
  }
});

app.listen(PORT, () => {
  console.log(`Backend running on http://localhost:${PORT}`);
});
