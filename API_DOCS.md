# DABeacon Public API Documentation

## Base URL
```
http://localhost:3000/api/v1
```

## Authentication
Most endpoints are public. Admin endpoints require `X-API-Key` header.

---

## 📊 Economic Analytics

### Get Cost Analytics for L2
Get DA spending and efficiency metrics for a specific L2.

```http
GET /api/v1/economics/:l2_id?days=7
```

**Parameters:**
- `l2_id` (path) - L2 network ID
- `days` (query, optional) - Number of days to analyze (default: 7)

**Response:**
```json
{
  "l2_id": "optimism-mainnet",
  "period_days": 7,
  "total_cost_usd": "1250.45",
  "total_data_gb": "12.345",
  "avg_cost_per_kb_usd": "0.0012",
  "daily_breakdown": [
    {
      "date": "2025-12-11",
      "total_submissions": 145,
      "total_cost_usd": "185.30",
      "avg_cost_per_kb_usd": "0.0013"
    }
  ]
}
```

### Compare Costs Across All L2s
Compare DA spending across all networks.

```http
GET /api/v1/economics/compare?days=7
```

**Response:**
```json
{
  "comparison": [
    {
      "l2_id": "arbitrum-one",
      "total_cost_usd": "2150.00",
      "total_data_gb": "18.5",
      "avg_cost_per_kb_usd": "0.0011",
      "total_submissions": 850
    },
    {
      "l2_id": "optimism-mainnet",
      "total_cost_usd": "1250.45",
      "total_data_gb": "12.3",
      "avg_cost_per_kb_usd": "0.0012",
      "total_submissions": 620
    }
  ],
  "period_days": 7
}
```

---

## 🏆 Leaderboard

### Get Current Rankings
Get performance rankings for all L2s.

```http
GET /api/v1/leaderboard?date=2025-12-11
```

**Parameters:**
- `date` (query, optional) - Specific date (default: latest)

**Response:**
```json
{
  "leaderboard": [
    {
      "l2_id": "base-mainnet",
      "l2_name": "Base",
      "overall_rank": 1,
      "overall_score": 92.5,
      "speed_score": 95.2,
      "speed_rank": 1,
      "reliability_score": 98.5,
      "reliability_rank": 2,
      "efficiency_score": 84.1,
      "efficiency_rank": 3,
      "metrics": {
        "avg_lag_seconds": 12.5,
        "da_availability_percent": 98.5,
        "avg_cost_per_kb_usd": 0.0008,
        "total_batches": 1250
      }
    }
  ],
  "generated_at": "2025-12-11T10:30:00Z"
}
```

### Get Ranking History
Get historical ranking trends for an L2.

```http
GET /api/v1/leaderboard/:l2_id/history?days=30
```

**Response:**
```json
{
  "l2_id": "optimism-mainnet",
  "history": [
    {
      "date": "2025-12-11",
      "overall_rank": 2,
      "overall_score": 88.5,
      "speed_rank": 3,
      "reliability_rank": 1,
      "efficiency_rank": 4
    }
  ],
  "period_days": 30
}
```

---

## 🚨 Incidents

### Get Active Incidents
Get all unresolved incidents or filter by L2.

```http
GET /api/v1/incidents?l2_id=optimism-mainnet
```

**Response:**
```json
{
  "incidents": [
    {
      "id": 42,
      "l2_id": "optimism-mainnet",
      "incident_type": "delayed_batch",
      "severity": "high",
      "title": "Optimism batch submission delayed",
      "description": "No batch submitted in 75 minutes",
      "detected_at": "2025-12-11T09:15:00Z",
      "resolved_at": null,
      "metadata": {
        "delay_seconds": 4500,
        "last_submission": "2025-12-11T08:00:00Z"
      }
    }
  ],
  "count": 1
}
```

---

## 🔮 Predictions

### Get Next Batch Prediction
Predict when the next batch will be submitted.

```http
GET /api/v1/predictions/:l2_id
```

**Response:**
```json
{
  "l2_id": "arbitrum-one",
  "predicted_next_batch_time": "2025-12-11T10:45:30Z",
  "predicted_cost_eth": 0.0025,
  "predicted_cost_usd": 7.50,
  "confidence_score": 0.85
}
```

### Get Prediction Accuracy
Check how accurate predictions have been.

```http
GET /api/v1/predictions/:l2_id/accuracy?days=7
```

**Response:**
```json
{
  "l2_id": "arbitrum-one",
  "accuracy": {
    "total_predictions": 145,
    "avg_error_seconds": 180.5,
    "avg_confidence": 0.78,
    "accuracy_5min": 0.65,
    "accuracy_10min": 0.88
  },
  "period_days": 7
}
```

---

## 📡 Existing Endpoints

### Health Check
```http
GET /health
```

### List L2 Networks
```http
GET /l2s
```

### Get Submissions
```http
GET /submissions?l2_id=optimism-mainnet&limit=50
```

### Get Metrics
```http
GET /metrics?l2_id=optimism-mainnet&window=1h
```

---

## Rate Limits

- **Free Tier**: 60 requests/minute
- **Pro Tier**: 600 requests/minute (requires API key)
- **Enterprise**: Unlimited (custom API key)

## Error Responses

```json
{
  "error": "Error message here"
}
```

**Status Codes:**
- `200` - Success
- `400` - Bad request
- `401` - Unauthorized
- `404` - Not found
- `429` - Rate limit exceeded
- `500` - Internal server error

---

## Webhooks (Coming Soon)

Subscribe to real-time events:
- `incident` - New incident detected
- `batch_submitted` - New batch posted to L1
- `cost_spike` - Unusual cost increase
- `prediction_accurate` - Prediction was validated

**Webhook Payload Example:**
```json
{
  "event": "incident",
  "incident_id": 42,
  "timestamp": "2025-12-11T10:30:00Z",
  "data": {
    "l2_id": "optimism-mainnet",
    "incident_type": "delayed_batch",
    "severity": "high",
    "title": "Batch submission delayed"
  }
}
```
