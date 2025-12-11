# DABeacon - Real Data Setup

## Current Status

✅ **12 L2 Networks Configured**  
✅ **Dashboard Built** (Next.js on port 3001)  
⚠️ **Backend Needs to Run** (for real L1 monitoring)

## Quick Start - Get Real Data

### Step 1: Start Backend (Terminal 1)
```powershell
cd C:\Users\Windows\DABeacon
npm start
```

**What it does:**
- Monitors Ethereum L1 for batch submissions from all 12 L2s
- Scans last 1000 L1 blocks (~3-4 hours of data)
- Verifies data availability
- Serves API on `http://localhost:3000`
- Broadcasts live updates via WebSocket

**First run takes 2-5 minutes** to scan L1 and populate database.

### Step 2: Start Dashboard (Terminal 2)
```powershell
cd C:\Users\Windows\DABeacon\dashboard
npm run dev
```

**Access at:** `http://localhost:3001`

## What You'll See

### Main Dashboard (`/`)
- **Real L2 batch submissions** from Ethereum L1
- **Live TPS metrics** calculated from actual submissions
- **Gas price trends** from L1 blocks
- **Transaction stream** showing real batch data
- **Security monitoring** for each submission

### Networks Page (`/networks`)
- **All 12 L2 Networks** with live stats
- **Total submissions** per network
- **Last submission time** (real-time)
- **Average lag** between L2 publish → L1 posting
- **Status badges** (Active/Idle/Stale)

## Networks Being Monitored

| Network | Type | Contract Address |
|---------|------|------------------|
| Optimism | Optimistic | `0xFF00...0010` |
| Arbitrum One | Optimistic | `0x4Dbd...AB3f` |
| Base | Optimistic | `0x4904...E97e` |
| zkSync Era | ZK Rollup | `0x3240...0324` |
| Polygon zkEVM | ZK Rollup | `0x5132...7aB2` |
| Linea | ZK Rollup | `0xd19d...876F` |
| Scroll | ZK Rollup | `0xa13B...1E556` |
| Starknet | ZK Rollup | `0xc662...D8c4` |
| Blast | Optimistic | `0x5050...b76C9` |
| Mode | Optimistic | `0x8B34...0C07` |
| Zora | Optimistic | `0x1a0a...1054` |
| Mantle | Optimistic | `0x3c3a...354` |

## Data Flow

```
Ethereum L1 Blocks
       ↓
Backend Monitors L1 Transactions
       ↓
Finds Batch Submissions to L2 Contracts
       ↓
Stores in PostgreSQL Database
       ↓
Broadcasts via WebSocket
       ↓
Dashboard Updates in Real-Time
```

## Troubleshooting

### No data appearing?

**Check backend is running:**
```powershell
curl http://localhost:3000/health
```

**Check L2s configured:**
```powershell
curl http://localhost:3000/l2s
```

**Check submissions:**
```powershell
curl http://localhost:3000/submissions
```

### Backend errors?

1. **Database connection** - Check `.env` has correct `DATABASE_URL`
2. **L1 RPC** - Check `.env` has valid `L1_RPC_URL` (Alchemy/Infura)
3. **No submissions yet** - Wait 2-5 minutes for initial L1 scan

### Dashboard shows "Backend not connected"?

- Backend must be running on port 3000
- Check WebSocket connection in browser console
- Ensure no firewall blocking localhost:3000

## Environment Variables

Required in `.env`:
```env
DATABASE_URL=postgresql://... # PostgreSQL connection
L1_RPC_URL=https://...        # Ethereum L1 RPC endpoint
PORT=3000                      # API server port
POLL_INTERVAL_SECONDS=30      # How often to check for new batches
```

## API Endpoints

- `GET /health` - Backend status
- `GET /l2s` - All configured networks
- `GET /submissions` - All batch submissions
- `GET /submissions?l2_id=optimism-mainnet` - Submissions for specific L2
- `GET /metrics?l2_id=base-mainnet&window=1h` - Health metrics
- `WS /` - Real-time WebSocket stream

## Expected Performance

**Initial Scan (first run):**
- ~1000 L1 blocks scanned
- ~50-200 submissions found (varies by activity)
- Takes 2-5 minutes depending on L1 RPC speed

**Real-time Updates:**
- New L1 blocks checked every 30 seconds
- New submissions appear within 30-60 seconds
- WebSocket broadcasts immediately when found

## No Mock Data!

Everything is **100% real** from Ethereum L1:
- ✅ Blocks = Real L2 batch submissions
- ✅ Transactions = Real batch data
- ✅ Stats = Calculated from real submissions
- ✅ Networks = Real L2 network configurations
- ✅ Metrics = Real DA availability scores

**Zero fake/mock/demo data.**
