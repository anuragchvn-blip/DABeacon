# Quick Start - Real L1 Data

## Step 1: Build & Start Backend (fetches real L1 data)

```powershell
cd C:\Users\Windows\DABeacon
npm run build
npm start
```

**Wait 2-5 minutes** - Backend scans Ethereum L1 blocks for real batch submissions

## Step 2: Open Dashboard

```powershell
cd C:\Users\Windows\DABeacon\dashboard
npm run dev
```

Visit: http://localhost:3001

## What You'll See

### ALL REAL DATA FROM ETHEREUM L1:
- ✅ Real batch submissions from 12 L2 networks
- ✅ Real transaction counts per batch
- ✅ Real lag times (L2 publish → L1 posting)
- ✅ Real data availability verification
- ✅ Live updates as new batches post to L1

### Networks Monitored:
1. Optimism
2. Arbitrum One  
3. Base
4. zkSync Era
5. Polygon zkEVM
6. Linea
7. Scroll
8. Starknet
9. Blast
10. Mode
11. Zora
12. Mantle

## Backend Logs to Watch

```
Starting DABeacon...
Initializing database...
Initializing L1 provider...
Starting poller...
[Poller] Scanning L1 for batch submissions
[Poller] Found X batches for L2 optimism-mainnet
[Poller] Broadcasting X batches...
```

## Zero Mock Data

Everything is 100% real from Ethereum L1. The backend:
1. Connects to Ethereum L1 via your RPC
2. Scans L1 blocks for transactions to L2 batch inbox contracts
3. Extracts batch data from calldata
4. Stores in PostgreSQL
5. Dashboard displays this real data

No fake/mock/demo data anywhere.
