# DABeacon — Fukasa Data-Availability Beacon

**Tagline**: _Small, auditable monitor that measures L2 data-availability, posts verifiable timelines, and emits compact health scores for clients and the Foundation._

## Overview

DABeacon is a minimal, production-ready TypeScript/Postgres application that continuously monitors L2 sequencers for data-availability of submitted batches. It produces verifiable timelines, computes deterministic health scores, and provides a REST API for querying metrics and alerts.

### Features

- **Continuous Monitoring**: Polls L2 sequencer APIs for new batch submissions
- **L1 Verification**: Confirms L1 transaction inclusion and timestamps using ethers
- **DA Fetching**: Concurrent fetching and verification of DA blobs (IPFS, Arweave, L1Log)
- **Health Scoring**: Deterministic DA health scores ∈ [0,1] based on availability, delays, and missing data
- **REST API**: Query L2s, submissions, metrics, and alerts
- **Minimal Dependencies**: Only `pg`, `express`, `axios`, `ethers`, `multiformats`
- **Auditable**: Raw SQL, ~12 core files, small surface area

## Quick Start

### Prerequisites

- Node.js >= 18
- Docker & Docker Compose (recommended)
- Postgres 15+

### Running with Docker Compose

```bash
# Clone repository
cd DABeacon

# Configure environment
cp .env.example .env
# Edit .env with your L1_RPC_URL and ADMIN_API_KEY

# Start services
docker compose up --build
```

The API will be available at `http://localhost:3000`.

### Manual Setup

```bash
# Install dependencies
npm install

# Configure environment
cp .env.example .env
# Edit .env with database and L1 RPC URLs

# Run migrations
npm run migrate

# Build TypeScript
npm run build

# Start application
npm start
```

## Environment Variables

| Variable                | Required | Description                                        |
| ----------------------- | -------- | -------------------------------------------------- |
| `DATABASE_URL`          | Yes      | Postgres connection string                         |
| `L1_RPC_URL`            | Yes      | Ethereum L1 RPC endpoint (e.g., Alchemy, Infura)   |
| `PORT`                  | No       | API server port (default: 3000)                    |
| `ADMIN_API_KEY`         | Yes      | Admin API key for protected endpoints              |
| `DA_FETCH_CONCURRENCY`  | No       | Concurrent DA fetch limit (default: 50)            |
| `IPFS_GATEWAY`          | No       | IPFS gateway URL (default: https://ipfs.io)        |
| `ARWEAVE_GATEWAY`       | No       | Arweave gateway URL (default: https://arweave.net) |
| `POLL_INTERVAL_SECONDS` | No       | Polling interval (default: 30)                     |
| `ALERT_WEBHOOK_URL`     | No       | Webhook URL for alerts                             |

## Architecture

```
┌─────────────┐
│   Poller    │ ◄── Polls L2 sequencer APIs (leader election via Postgres advisory lock)
└──────┬──────┘
       │
       ├──► Insert submissions to Postgres
       │
       ├──► Verify L1 inclusion (via ethers)
       │
       └──► Queue DA fetch tasks
              │
              ▼
       ┌──────────────┐
       │  DA Fetcher  │ ◄── Bounded concurrency queue (IPFS/Arweave/L1Log)
       └──────┬───────┘
              │
              └──► Update da_fetchable, da_verified
                   │
                   ▼
            ┌──────────────┐
            │  Postgres    │
            └──────────────┘
                   │
                   ▼
            ┌──────────────┐
            │  Express API │ ◄── REST API for queries
            └──────────────┘
```

## API Endpoints

### Health Check

```
GET /health
```

Returns poller and DA fetcher status.

### L2 Management

```
GET /l2s
```

List all configured L2s.

```
POST /l2s
Headers: x-api-key: <ADMIN_API_KEY>
Body: {
  "id": "optimism-mainnet",
  "name": "Optimism Mainnet",
  "type": "optimistic",
  "sequencer_api": "https://sequencer-api.optimism.io/batches",
  "l1_contract_address": "0x...",
  "da_type": "L1Log"
}
```

Add new L2 configuration (admin only).

### Submissions

```
GET /submissions?l2_id=<id>&from=<ISO8601>&to=<ISO8601>&limit=<n>
```

Query submissions with optional filters.

```
GET /submissions/:id
```

Get single submission details.

### Metrics

```
GET /metrics?l2_id=<id>&window=<1h|1d>
```

Get DA health metrics. Returns both stored metrics and real-time computed score.

**Real-time metrics include:**

- `total_submissions`: Total batches in window
- `da_available_count`: Fetchable DA blobs
- `median_da_delay_seconds`: Median delay from L2 publish to L1 inclusion
- `da_health_score`: Computed score ∈ [0,1]
- `components`: Availability, normalized delay, missing rate

### Alerts

```
GET /alerts?l2_id=<id>&limit=<n>
```

Get recent alerts.

### Export

```
POST /export
Body: {
  "l2_id": "optimism-mainnet",
  "from": "2024-01-01T00:00:00Z",
  "to": "2024-01-31T23:59:59Z"
}
```

Generate CSV export of submissions.

## Alert Thresholds

DABeacon monitors submissions and metrics continuously and triggers alerts based on these rules:

1. **Missing DA**: Alert if `da_fetchable=false` for > 30 minutes
2. **Low Health Score**: Alert if `DA_health_score < 0.4` for > 2 consecutive windows
3. **High Missing Rate**: Alert if fraction of missing DA in last hour > 10%

Alerts are sent to the configured `ALERT_WEBHOOK_URL` as JSON POST requests.

## Health Score Formula

The DA health score is computed using the following mathematical formula:

```
A = N_fetchable / N                    (availability rate)
Dm = median(posted_at_l1 - published_at_l2)  (median delay in seconds)
Dn = 1 / (1 + log(1 + Dm))             (normalized delay)
M = 1 - A                               (missing rate)
S = σ(wA·A + wD·Dn + wM·(1-M) - b)     (health score)

where σ(x) = 1 / (1 + e^(-x))          (sigmoid function)
```

**Default weights**: `wA = 2.0`, `wD = 1.0`, `wM = 1.0`, `b = 1.5`

**Score interpretation**: S ~ 0 (worst), S ~ 1 (best)

## Adding an L2

To monitor a new L2, you need to:

1. Obtain the sequencer API endpoint
2. Determine the DA type (IPFS, Arweave, or L1Log)
3. Add the L2 via API:

```bash
curl -X POST http://localhost:3000/l2s \
  -H "Content-Type: application/json" \
  -H "x-api-key: YOUR_ADMIN_KEY" \
  -d '{
    "id": "my-l2-mainnet",
    "name": "My L2 Mainnet",
    "type": "zk-rollup",
    "sequencer_api": "https://sequencer.my-l2.io/api/batches",
    "l1_contract_address": "0x1234...",
    "da_type": "IPFS"
  }'
```

**Important**: The sequencer API must return batches in the expected format. You may need to modify `src/poller.ts` to adapt to your L2's specific API response structure.

## Development

### Run Tests

```bash
npm test
```

### Export Data

```bash
npm run export -- --l2_id optimism-mainnet --from 2024-01-01 --to 2024-01-31 --output exports/jan.csv
```

### Run Migrations

```bash
npm run migrate
```

## Database Schema

### Tables

- **l2s**: L2 configurations
- **submissions**: Batch submission records
- **metrics**: Computed health metrics
- **alerts**: Alert history
- **migrations**: Migration tracking

See `migrations/001_schema.sql` for complete schema definition.

## Deployment

### Single-Node Deployment

Use Docker Compose (as shown in Quick Start). The poller uses Postgres advisory locks for leader election, so multiple instances can run safely with only one actively polling.

### Horizontal Scaling

To scale:

1. **Poller**: Run multiple instances. Leader election ensures only one polls at a time.
2. **API**: Add load balancer and scale API instances horizontally.
3. **DA Fetcher**: Already uses bounded concurrency within each instance.

### Data Retention

By default, all submissions are retained indefinitely. For production:

- Keep hot data for 90 days in Postgres
- Archive older data to cold storage (Parquet, S3)
- Use scheduled jobs to prune old submissions

## Observability

### Metrics

DABeacon logs structured JSON to stdout. You can export Prometheus metrics by adding a `/metrics` endpoint (not included in minimal version).

**Key metrics to monitor:**

- `poll_latency`: Time to complete one poll cycle
- `da_fetch_latency`: Average DA fetch time
- `da_fetch_errors`: DA fetch error count
- `last_submission_seq_per_l2`: Last processed sequence number

### Logs

All logs are JSON-formatted for easy parsing with log aggregation tools (e.g., ELK, Datadog).

## Security

- **Admin endpoints** require `ADMIN_API_KEY` via `x-api-key` header
- **Database credentials** via `DATABASE_URL` environment variable (never logged)
- **L1 RPC** trusted provider; for high-trust use multiple RPCs and tally results
- **Rate limiting**: Respect sequencer API rate limits

## License

MIT

## Contributing

This is a minimal, auditable implementation. Contributions should maintain:

- **Minimal LOC**: Keep code concise and readable
- **No ORMs**: Use raw SQL for auditability
- **Small dependencies**: Add dependencies only when strictly necessary
- **Clear specifications**: Document all formulas and thresholds

---

For questions or issues, please refer to the source code documentation in `src/` files.
