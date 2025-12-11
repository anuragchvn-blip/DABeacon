# DABeacon Quick Start Guide

## Prerequisites
- PostgreSQL database running
- Ethereum L1 RPC endpoint (Alchemy/Infura)
- Environment variables configured in `.env`

## Start the Full Stack

### 1. Start Backend (monitors L1 and serves API)
```powershell
# From DABeacon root directory
npm start
```
This will:
- Monitor Ethereum L1 for all 12 L2 batch submissions
- Fetch and verify data availability
- Serve API on `http://localhost:3000`
- Provide WebSocket stream for real-time updates

### 2. Start Dashboard (in a new terminal)
```powershell
# From DABeacon/dashboard directory
cd dashboard
npm run dev
```
This will:
- Start Next.js dashboard on `http://localhost:3001`
- Connect to backend WebSocket for real-time data
- Display all networks with live statistics

## Current Status

### Networks Configured (12 Total)
- **Optimistic Rollups**: Optimism, Arbitrum One, Base, Blast, Mode, Zora, Mantle
- **ZK Rollups**: zkSync Era, Polygon zkEVM, Linea, Scroll, Starknet

### Why No Submissions Yet?
The backend needs to:
1. **Scan L1 blocks** for batch submissions to each L2's contract
2. **Fetch calldata/blobs** from L1 transactions
3. **Verify data availability** 
4. **Store in database** and broadcast via WebSocket

This happens automatically when the backend runs, but it takes time to:
- Scan recent L1 blocks (last 1000 blocks by default)
- Process transactions to batch inbox contracts
- Verify each submission

### First Run Expectations
- **Initial scan**: 2-5 minutes to scan 1000 L1 blocks
- **First submissions**: Should appear within 5-10 minutes
- **Real-time updates**: After initial scan, new submissions appear within 30 seconds

## Troubleshooting

### No submissions appearing?
1. Check backend is running: `http://localhost:3000/health`
2. Check L1 RPC is working: Look for "Initializing L1 provider" in logs
3. Check database connection: Look for "Initializing database" in logs
4. Check which L2s are configured: `http://localhost:3000/l2s`

### Dashboard shows mock data?
- The dashboard generates demo transactions/blocks for visualization
- Real L2 submission data comes from `/l2s` and `/submissions` endpoints
- Networks page shows **real database data only**

### Backend logs to watch for
```
Starting DABeacon...
Initializing database...
Initializing L1 provider...
Starting poller...
[Poller] Found X batches for L2 optimism-mainnet
[Poller] Broadcasting X batches...
```

## Environment Variables Required

```env
# Database
DATABASE_URL=postgresql://user:password@localhost:5432/dabeacon

# Ethereum L1 RPC (required for monitoring)
L1_RPC_URL=https://eth-mainnet.g.alchemy.com/v2/YOUR_KEY

# API Server
PORT=3000

# Polling
POLL_INTERVAL_SECONDS=30
```

## Manual Testing

### Check if L2s are configured
```powershell
curl http://localhost:3000/l2s
```

### Check submissions
```powershell
curl http://localhost:3000/submissions
```

### Check specific L2
```powershell
curl http://localhost:3000/submissions?l2_id=optimism-mainnet
```
