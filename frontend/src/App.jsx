import { useEffect, useState } from "react";

const API_URL = "http://localhost:5000/api/forecast";
const MANUAL_API_URL = "http://localhost:5000/api/forecast-manual";
const SUB_CATEGORIES_URL = "http://localhost:5000/api/sub-categories";

function parseManualPrices(raw) {
  const tokens = raw.split(",").map((value) => value.trim()).filter(Boolean);
  const values = [];
  const invalid = [];

  tokens.forEach((token) => {
    const number = Number(token);
    if (Number.isFinite(number) && number >= 0) {
      values.push(number);
    } else {
      invalid.push(token);
    }
  });

  return { values, invalid };
}

export default function App() {
  const [subCategories, setSubCategories] = useState([]);
  const [selectedSubCategory, setSelectedSubCategory] = useState("");
  const [monthsAhead, setMonthsAhead] = useState(7);
  const [manualPriceInput, setManualPriceInput] = useState("120, 125, 131, 128, 136");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [loadingSubCategories, setLoadingSubCategories] = useState(true);

  useEffect(() => {
    async function loadSubCategories() {
      setLoadingSubCategories(true);
      try {
        const response = await fetch(SUB_CATEGORIES_URL);
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error || "Failed to load sub-categories.");
        }

        setSubCategories(data.subCategories || []);
        setSelectedSubCategory((data.subCategories || [])[0] || "");
      } catch (err) {
        setError(err.message || "Unexpected error while loading sub-categories.");
      } finally {
        setLoadingSubCategories(false);
      }
    }

    loadSubCategories();
  }, []);

  async function runRequest(url, payload) {
    setError("");
    setResult(null);

    const months = Number(monthsAhead);
    if (!Number.isFinite(months) || months < 1) {
      setError("Please enter a valid number of months (minimum 1).");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...payload,
          monthsAhead: months
        })
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Forecast request failed.");
      }

      setResult(data);
    } catch (err) {
      setError(err.message || "Unexpected error occurred.");
    } finally {
      setLoading(false);
    }
  }

  function handleDatasetForecast(event) {
    event.preventDefault();
    if (!selectedSubCategory) {
      setError("Please choose a sub-category.");
      return;
    }
    runRequest(API_URL, { subCategory: selectedSubCategory });
  }

  function handleManualForecast() {
    const parsed = parseManualPrices(manualPriceInput);
    if (parsed.invalid.length > 0) {
      setError(`Invalid manual prices: ${parsed.invalid.join(", ")}`);
      return;
    }
    if (parsed.values.length < 2) {
      setError("Please provide at least 2 manual prices.");
      return;
    }
    runRequest(MANUAL_API_URL, { priceHistory: parsed.values });
  }

  return (
    <main className="page">
      <section className="card">
        <h1>Sales Forecasting System</h1>
        <p className="subtitle">Use either dataset-based prediction or manual price-only prediction.</p>

        <label className="sharedField">
          Number Of Months To Predict
          <input
            type="number"
            min="1"
            max="60"
            value={monthsAhead}
            onChange={(e) => setMonthsAhead(e.target.value)}
            placeholder="7"
          />
        </label>

        <section className="inputGrid">
          <form onSubmit={handleDatasetForecast} className="form sectionCard">
            <h2>Dataset Forecast</h2>
            <label>
              Sub-Category
              <select
                value={selectedSubCategory}
                onChange={(e) => setSelectedSubCategory(e.target.value)}
                disabled={loadingSubCategories || subCategories.length === 0}
              >
                {subCategories.map((subCategory) => (
                  <option key={subCategory} value={subCategory}>{subCategory}</option>
                ))}
              </select>
            </label>

            <div className="buttonRow">
              <button type="submit" disabled={loading || loadingSubCategories}>
                {loading ? "Processing..." : "Predict From Dataset"}
              </button>
            </div>
          </form>

          <section className="form sectionCard">
            <h2>Manual Forecast</h2>
            <label>
              Manual Price History (comma-separated)
              <textarea
                value={manualPriceInput}
                onChange={(e) => setManualPriceInput(e.target.value)}
                rows={3}
                placeholder="120, 125, 131, 128, 136"
              />
            </label>

            <div className="buttonRow">
              <button type="button" className="secondaryBtn" disabled={loading} onClick={handleManualForecast}>
                {loading ? "Processing..." : "Predict From Manual Input"}
              </button>
            </div>
          </section>
        </section>

        {error && <p className="error">{error}</p>}

        {result && (
          <section className="resultsCompare">
            <section className="resultBlock">
              <h3>Item Price Forecast Result</h3>
              <p><strong>Source:</strong> {result.source}</p>
              {result.subCategory && <p><strong>Sub-Category:</strong> {result.subCategory}</p>}
              <p><strong>Forecast Months:</strong> {result.forecastMonths}</p>
              <p><strong>Algorithm:</strong> {result.modelSummary.algorithm}</p>
              <p><strong>Equation:</strong> {result.modelSummary.equation}</p>

              <div className="tableWrap">
                <table>
                  <thead>
                    <tr>
                      <th>Month</th>
                      <th>Predicted Item Price</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(result.forecastRows || []).map((row, index) => (
                      <tr key={row.label || index}>
                        <td>{row.label}</td>
                        <td>{row.predictedItemPrice}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </section>
        )}
      </section>
    </main>
  );
}
