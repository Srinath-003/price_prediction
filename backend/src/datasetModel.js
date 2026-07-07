import fs from "fs";
import { linearRegressionForecast } from "./regression.js";

function parseOrderDate(dateValue) {
  const cleaned = String(dateValue || "").trim();
  const parts = cleaned.split(/[/-]/).map((token) => Number(token));

  if (parts.length !== 3 || parts.some((value) => !Number.isFinite(value))) {
    return null;
  }

  let year;
  let month;
  let day;

  if (parts[2] > 999) {
    year = parts[2];
    month = parts[0];
    day = parts[1];
  } else if (parts[0] > 999) {
    year = parts[0];
    month = parts[1];
    day = parts[2];
  } else {
    return null;
  }

  if (month > 12 && day <= 12) {
    const temp = month;
    month = day;
    day = temp;
  }

  if (year < 1900 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }

  const parsed = new Date(Date.UTC(year, month - 1, day));
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }

  return parsed;
}

function loadDatasetRows(datasetPath) {
  const raw = fs.readFileSync(datasetPath, "utf8");
  const lines = raw.split(/\r?\n/).filter(Boolean);

  if (lines.length < 2) {
    throw new Error("Dataset is empty or invalid.");
  }

  const headers = lines[0].split("\t").map((header) => header.trim());
  const orderDateIndex = headers.indexOf("Order Date");
  const salesIndex = headers.indexOf("Sales");
  const quantityIndex = headers.indexOf("Quantity");
  const subCategoryIndex = headers.indexOf("Sub-Category");

  if (orderDateIndex === -1 || salesIndex === -1 || quantityIndex === -1 || subCategoryIndex === -1) {
    throw new Error("Dataset must include 'Order Date', 'Sales', 'Quantity', and 'Sub-Category' columns.");
  }

  const rows = [];

  for (let i = 1; i < lines.length; i += 1) {
    const columns = lines[i].split("\t");
    rows.push({
      orderDate: columns[orderDateIndex],
      sales: Number(columns[salesIndex]),
      quantity: Number(columns[quantityIndex]),
      subCategory: String(columns[subCategoryIndex] || "").trim()
    });
  }

  return { lines, rows };
}

export function getDatasetSubCategories(datasetPath) {
  const { rows } = loadDatasetRows(datasetPath);
  const unique = Array.from(
    new Set(rows.map((row) => row.subCategory).filter((value) => value.length > 0))
  ).sort((a, b) => a.localeCompare(b));

  if (unique.length === 0) {
    throw new Error("No sub-categories found in dataset.");
  }

  return unique;
}

function loadDatasetSeries(datasetPath, selectedSubCategory) {
  const { lines, rows } = loadDatasetRows(datasetPath);

  const validRows = rows.filter((row) => {
    if (!Number.isFinite(row.sales) || !Number.isFinite(row.quantity) || row.quantity <= 0) {
      return false;
    }

    const parsedDate = parseOrderDate(row.orderDate);
    if (!parsedDate) {
      return false;
    }

    if (selectedSubCategory && row.subCategory.toLowerCase() !== selectedSubCategory.toLowerCase()) {
      return false;
    }

    return true;
  });

  if (validRows.length < 2) {
    throw new Error(`Not enough data for sub-category '${selectedSubCategory}'.`);
  }

  const monthlyAggregateMap = new Map();

  validRows.forEach((row) => {
    const date = parseOrderDate(row.orderDate);
    const year = date.getUTCFullYear();
    const month = String(date.getUTCMonth() + 1).padStart(2, "0");
    const key = `${year}-${month}`;

    const current = monthlyAggregateMap.get(key) || { sales: 0, quantity: 0 };
    monthlyAggregateMap.set(key, {
      sales: current.sales + row.sales,
      quantity: current.quantity + row.quantity
    });
  });

  const monthLabels = Array.from(monthlyAggregateMap.keys()).sort();
  if (monthLabels.length < 2) {
    throw new Error(`Not enough monthly points for sub-category '${selectedSubCategory}'.`);
  }

  const monthlyUnitPriceSeries = monthLabels.map((label) => {
    const totals = monthlyAggregateMap.get(label);
    const avgUnitPrice = totals.sales / totals.quantity;
    return Number(avgUnitPrice.toFixed(2));
  });

  return {
    lines,
    validRows,
    monthLabels,
    monthlyUnitPriceSeries
  };
}

export function trainFromDataset(datasetPath, monthsAhead = 7, selectedSubCategory = "") {
  const { lines, validRows, monthLabels, monthlyUnitPriceSeries } = loadDatasetSeries(datasetPath, selectedSubCategory);
  const model = linearRegressionForecast(monthlyUnitPriceSeries, monthsAhead);

  const forecastRows = model.forecast.map((predictedItemPrice, index) => ({
    label: String(index + 1),
    monthAhead: index + 1,
    predictedItemPrice
  }));

  return {
    message: "Model trained from dataset.csv and item price forecast generated successfully.",
    runType: "dataset",
    source: "dataset.csv",
    metric: "average_item_price",
    subCategory: selectedSubCategory,
    forecastMonths: monthsAhead,
    modelSummary: {
      algorithm: model.model,
      equation: model.equation,
      slope: model.slope,
      intercept: model.intercept
    },
    inputDetails: {
      historicalDataPoints: monthlyUnitPriceSeries.length
    },
    datasetDetails: {
      totalRows: lines.length - 1,
      validRowsUsed: validRows.length,
      monthlyPointsUsed: monthLabels.length,
      trainingRange: {
        from: monthLabels[0],
        to: monthLabels[monthLabels.length - 1]
      }
    },
    forecastRows,
    forecast: model.forecast
  };
}
