# Sales Forecasting System

A simple full-stack app for predicting future item prices.

- `frontend/`: React + Vite UI
- `backend/`: Node.js + Express API
- `backend/src/dataset.csv`: source data for dataset-based forecasting

## Features

- Dataset mode: forecast by selected sub-category
- Manual mode: forecast from user-entered price history
- Linear regression based prediction

## How It Works

1. The frontend collects user input.
2. It sends a request to the backend API.
3. The backend validates the input.
4. The backend prepares historical data and runs linear regression.
5. The frontend displays predicted prices.

## Backend Summary

Main backend files:

- `backend/src/server.js`: API routes and server setup
- `backend/src/regression.js`: linear regression logic
- `backend/src/datasetModel.js`: dataset parsing, filtering, and monthly aggregation

Dataset mode:

- Reads `dataset.csv`
- Filters rows by sub-category
- Groups data by month
- Calculates average item price per month
- Forecasts future prices

Manual mode:

- Takes user-entered price history
- Validates values
- Forecasts future prices directly

## API Endpoints

### `GET /api/health`

Check backend status.

### `GET /api/sub-categories`

Returns available sub-categories from the dataset.

### `POST /api/forecast`

Forecast from dataset history.

```json
{
  "subCategory": "Chairs",
  "monthsAhead": 7
}
```

### `POST /api/forecast-manual`

Forecast from manual price history.

```json
{
  "priceHistory": [120, 125, 131, 128, 136],
  "monthsAhead": 7
}
```

## Run The Project

### Backend

```bash
cd backend
npm install
npm run dev
```

Runs on `http://localhost:5000`

### Frontend

```bash
cd frontend
npm install
npm run dev
```

Usually runs on `http://localhost:5173`

## Notes

- The frontend currently uses hardcoded backend URLs pointing to port `5000`
- The forecasting model is simple linear regression
- The project uses a local CSV file, not a database
