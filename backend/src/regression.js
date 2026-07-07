function validateData(points) {
  if (!Array.isArray(points) || points.length < 2) {
    throw new Error("Provide at least 2 sales data points.");
  }

  points.forEach((point, index) => {
    if (!Number.isFinite(point)) {
      throw new Error(`Data point at index ${index} is not a valid number.`);
    }
  });
}

export function linearRegressionForecast(salesHistory, periods = 7) {
  validateData(salesHistory);

  const n = salesHistory.length;
  const xValues = Array.from({ length: n }, (_, i) => i + 1);
  const yValues = salesHistory;

  const sumX = xValues.reduce((acc, x) => acc + x, 0);
  const sumY = yValues.reduce((acc, y) => acc + y, 0);
  const sumXY = xValues.reduce((acc, x, i) => acc + x * yValues[i], 0);
  const sumX2 = xValues.reduce((acc, x) => acc + x * x, 0);

  const denominator = n * sumX2 - sumX * sumX;
  if (denominator === 0) {
    throw new Error("Unable to fit regression line for the provided data.");
  }

  const slope = (n * sumXY - sumX * sumY) / denominator;
  const intercept = (sumY - slope * sumX) / n;

  const forecast = Array.from({ length: periods }, (_, i) => {
    const x = n + i + 1;
    const predicted = intercept + slope * x;
    return Number(Math.max(0, predicted).toFixed(2));
  });

  return {
    model: "Linear Regression",
    equation: `y = ${slope.toFixed(4)}x + ${intercept.toFixed(4)}`,
    slope: Number(slope.toFixed(4)),
    intercept: Number(intercept.toFixed(4)),
    forecast
  };
}
