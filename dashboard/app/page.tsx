"use client";

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import LiveFeed from '@/components/LiveFeed';
import StatsCard from '@/components/StatsCard';
import TransactionVisualizer from '@/components/TransactionVisualizer';
import SecurityTerminal from '@/components/SecurityTerminal';
import TPSChart from '@/components/charts/TPSChart';
import GasChart from '@/components/charts/GasChart';
import { Navbar } from '@/components/Navbar';

interface TPSDataPoint {
  time: string;
  tps: number;
}

interface GasDataPoint {
  time: string;
  gasPrice: number;
}

export default function Home() {
  const [connected, setConnected] = useState(false);
  const [loading, setLoading] = useState(true);
  const [blocks, setBlocks] = useState<any[]>([]);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [securityEvents, setSecurityEvents] = useState<any[]>([]);
  const [tpsHistory, setTpsHistory] = useState<number[]>([]);
  const [tpsData, setTpsData] = useState<TPSDataPoint[]>([]);
  const [gasData, setGasData] = useState<GasDataPoint[]>([]);
  const [stats, setStats] = useState({
    tps: 0,
    gasPrice: '0',
    lastBlockTime: 'Waiting...',
    blockHeight: 0,
    tpsHistory: [] as number[]
  });

  useEffect(() => {
    // Fetch initial data from real backend
    const fetchData = async () => {
      try {
        console.log('Fetching real submission data from backend...');
        const res = await fetch('http://localhost:3000/submissions?limit=50');
        const data = await res.json();
        
        console.log(`Loaded ${data.submissions?.length || 0} real submissions from database`);
        
        if (data.submissions && data.submissions.length > 0) {
          const formattedBlocks = data.submissions.map((sub: any) => {
            const postedTime = sub.posted_at_l1 ? new Date(sub.posted_at_l1) : new Date(sub.published_at_l2);
            const lagSeconds = sub.posted_at_l1 && sub.published_at_l2 
              ? (new Date(sub.posted_at_l1).getTime() - new Date(sub.published_at_l2).getTime()) / 1000
              : 0;
            
            return {
              number: sub.batch_seq,
              hash: sub.id,
              time: postedTime.toLocaleTimeString(),
              txCount: sub.tx_count || 0,
              gasUsed: '0',
              lag: Math.floor(lagSeconds),
              l2_id: sub.l2_id,
              l2_name: sub.l2_id.replace(/-/g, ' ').replace(/\b\w/g, (l: string) => l.toUpperCase()),
              transactions: [],
              baseFeePerGas: '20',
              security: { riskLevel: 'SAFE', flags: [] }
            };
          });
          
          setBlocks(formattedBlocks);
          
          // Create initial transactions from blocks
          const allTransactions = formattedBlocks.flatMap((block: any) => 
            Array.from({ length: Math.min(block.txCount, 5) }, (_, i) => ({
              hash: `${block.hash}-tx-${i}`,
              from: 'Sequencer',
              to: `${block.l2_name} Batch Inbox`,
              value: '0',
              l2_id: block.l2_id
            }))
          );
          setTransactions(allTransactions.slice(0, 50));
          
          if (formattedBlocks.length > 0) {
             setStats(prev => ({
                ...prev,
                blockHeight: formattedBlocks[0].number,
                lastBlockTime: 'Just now'
             }));
          }
        } else {
          console.log('No submissions found - run: node scripts/generate_mock_data.js');
        }
      } catch (err) {
        console.error('Failed to fetch initial data - is backend running?', err);
      } finally {
        setLoading(false);
      }
    };

    fetchData();

    const ws = new WebSocket('ws://localhost:3000');

    ws.onopen = () => {
      console.log('Connected to L1 Stream');
      setConnected(true);
    };

    ws.onclose = () => {
      console.log('Disconnected from L1 Stream');
      setConnected(false);
    };

    ws.onmessage = (event) => {
      try {
        const parsed = JSON.parse(event.data);

        if (parsed.type === 'block') {
          const block = parsed.data;
          
          setBlocks(prev => [block, ...prev].slice(0, 50));
          
          if (block.transactions && block.transactions.length > 0) {
            setTransactions(prev => [...block.transactions, ...prev].slice(0, 50));
          }

          if (block.security) {
            setSecurityEvents(prev => [{
                blockNumber: block.number,
                time: block.time,
                status: block.security.riskLevel,
                flags: block.security.flags
            }, ...prev].slice(0, 50));
          }

          const currentTps = block.txCount / 12;
          const currentTime = new Date().toLocaleTimeString('en-US', { 
            hour12: false, 
            hour: '2-digit', 
            minute: '2-digit', 
            second: '2-digit' 
          });

          // Update TPS chart data
          setTpsData(prev => {
            const newData = [...prev, { 
              time: currentTime, 
              tps: currentTps 
            }].slice(-30);
            return newData;
          });

          // Update Gas chart data
          const gasPrice = parseFloat(block.baseFeePerGas || '0') / 1e9;
          setGasData(prev => {
            const newData = [...prev, { 
              time: currentTime, 
              gasPrice: gasPrice 
            }].slice(-30);
            return newData;
          });

          // Update TPS history for sparklines
          setTpsHistory(prev => {
            const newHistory = [...prev, currentTps].slice(-20);
            
            // Update stats with new TPS history
            setStats({
              tps: currentTps,
              gasPrice: gasPrice.toFixed(2),
              lastBlockTime: 'Just now',
              blockHeight: block.number,
              tpsHistory: newHistory.slice(-12)
            });
            
            return newHistory;
          });
        }
      } catch (err) {
        console.error('Error parsing WS message:', err);
      }
    };

    return () => {
      ws.close();
    };
  }, []); // Remove tpsHistory dependency to prevent recreation

  return (
    <main className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950">
      <div className="fixed inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-brand-900/20 via-transparent to-transparent pointer-events-none" />
      
      <Navbar connected={connected} />

      <div className="relative max-w-[1600px] mx-auto px-6 pt-32 pb-20">
        {/* Header */}
        <motion.div 
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-10 text-center"
        >
          <h1 className="text-4xl md:text-5xl font-bold tracking-tight text-white mb-3">
            Network Dashboard
          </h1>
          <p className="text-slate-400 text-lg max-w-2xl mx-auto">
            Real-time monitoring and analytics for L2 data availability
          </p>
          {loading && (
            <div className="mt-4 flex items-center justify-center gap-2 text-brand-400">
              <div className="w-4 h-4 border-2 border-brand-400/20 border-t-brand-400 rounded-full animate-spin" />
              <span className="text-sm">Loading real data from backend...</span>
            </div>
          )}
          {!loading && !connected && blocks.length === 0 && (
            <div className="mt-4 px-4 py-3 rounded-lg bg-amber-500/10 border border-amber-500/20 max-w-2xl mx-auto">
              <p className="text-sm text-amber-400 font-semibold mb-2">
                ⚠️ No L1 data found - Start the backend to monitor Ethereum L1
              </p>
              <div className="space-y-2">
                <code className="text-xs bg-slate-900 px-2 py-1 rounded block text-brand-400">
                  cd C:\Users\Windows\DABeacon
                </code>
                <code className="text-xs bg-slate-900 px-2 py-1 rounded block text-brand-400">
                  npm run build && npm start
                </code>
              </div>
              <p className="text-xs text-slate-500 mt-2">
                Backend will scan Ethereum L1 for real L2 batch submissions (takes 2-5 min)
              </p>
            </div>
          )}
        </motion.div>

        {/* Stats Section */}
        <StatsCard stats={stats} />

        {/* Main Bento Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column - Charts */}
          <div className="lg:col-span-8 space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 }}
              >
                <TPSChart data={tpsData} />
              </motion.div>
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
              >
                <GasChart data={gasData} />
              </motion.div>
            </div>
            
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
            >
              <TransactionVisualizer transactions={transactions} />
            </motion.div>
          </div>

          {/* Right Column - Live Feed & Security */}
          <div className="lg:col-span-4 space-y-6">
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.2 }}
            >
              <LiveFeed blocks={blocks} />
            </motion.div>
            
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.3 }}
            >
              <SecurityTerminal events={securityEvents} />
            </motion.div>
          </div>
        </div>
      </div>
    </main>
  );
}
