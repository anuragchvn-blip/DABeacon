"use client";

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Navbar } from '@/components/Navbar';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Network, Activity, Clock, Database, AlertCircle, CheckCircle, RefreshCw } from 'lucide-react';

interface L2Network {
  id: string;
  name: string;
  type: string;
  da_type: string;
  sequencer_api: string;
  l1_contract_address?: string;
  notes?: Record<string, any>;
}

interface NetworkStats {
  l2_id: string;
  total_submissions: number;
  last_submission?: Date;
  avg_lag_seconds?: number;
}

export default function NetworksPage() {
  const [connected, setConnected] = useState(false);
  const [networks, setNetworks] = useState<L2Network[]>([]);
  const [networkStats, setNetworkStats] = useState<Record<string, NetworkStats>>({});
  const [loading, setLoading] = useState(true);
  const [lastUpdate, setLastUpdate] = useState<Date>(new Date());

  // WebSocket connection for real-time updates
  useEffect(() => {
    const ws = new WebSocket('ws://localhost:3000');

    ws.onopen = () => {
      console.log('Networks page: WebSocket connected');
      setConnected(true);
    };

    ws.onclose = () => {
      console.log('Networks page: WebSocket disconnected');
      setConnected(false);
    };

    ws.onmessage = (event) => {
      try {
        const parsed = JSON.parse(event.data);
        
        // When a new block/submission comes in, update the relevant network stats
        if (parsed.type === 'block' || parsed.type === 'submission') {
          const data = parsed.data;
          const l2Id = data.l2_id;
          
          if (l2Id) {
            setNetworkStats(prev => ({
              ...prev,
              [l2Id]: {
                l2_id: l2Id,
                total_submissions: (prev[l2Id]?.total_submissions || 0) + 1,
                last_submission: new Date(),
                avg_lag_seconds: data.lag_seconds || prev[l2Id]?.avg_lag_seconds || 0
              }
            }));
            setLastUpdate(new Date());
          }
        }
      } catch (err) {
        console.error('Error parsing WebSocket message:', err);
      }
    };

    return () => {
      ws.close();
    };
  }, []);

  useEffect(() => {
    const fetchNetworks = async () => {
      try {
        // Fetch all L2 networks
        const res = await fetch('http://localhost:3000/l2s');
        const data = await res.json();
        
        if (data.l2s && data.l2s.length > 0) {
          setNetworks(data.l2s);
          
          // Fetch stats for each network in parallel
          const statsPromises = data.l2s.map(async (network: L2Network) => {
            try {
              // Get total count and latest submission for this L2
              const statsRes = await fetch(`http://localhost:3000/submissions?l2_id=${network.id}&limit=1`);
              const statsData = await statsRes.json();
              
              // Get metrics for this L2
              const metricsRes = await fetch(`http://localhost:3000/metrics?l2_id=${network.id}&window=1h`);
              const metricsData = await metricsRes.json();
              
              if (statsData.submissions && statsData.submissions.length > 0) {
                const latest = statsData.submissions[0];
                return {
                  l2_id: network.id,
                  total_submissions: statsData.count || 0,
                  last_submission: new Date(latest.posted_at_l1 || latest.published_at_l2),
                  avg_lag_seconds: metricsData?.avg_lag_seconds || latest.lag_seconds || 0
                };
              }
              return { l2_id: network.id, total_submissions: 0 };
            } catch (err) {
              console.error(`Failed to fetch stats for ${network.id}:`, err);
              return { l2_id: network.id, total_submissions: 0 };
            }
          });
          
          const stats = await Promise.all(statsPromises);
          const statsMap: Record<string, NetworkStats> = {};
          stats.forEach(stat => {
            statsMap[stat.l2_id] = stat;
          });
          setNetworkStats(statsMap);
        }
      } catch (err) {
        console.error('Failed to fetch networks:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchNetworks();
    
    // Refresh every 30 seconds for networks that haven't had recent updates
    const interval = setInterval(fetchNetworks, 30000);

    return () => clearInterval(interval);
  }, []);

  const getNetworkStatus = (network: L2Network) => {
    const stats = networkStats[network.id];
    if (!stats || stats.total_submissions === 0) return 'inactive';
    
    if (stats.last_submission) {
      const timeSince = Date.now() - stats.last_submission.getTime();
      if (timeSince < 300000) return 'active'; // Less than 5 minutes
      if (timeSince < 3600000) return 'idle'; // Less than 1 hour
    }
    return 'stale';
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'active':
        return <Badge variant="success" size="sm" icon={<CheckCircle className="w-3 h-3" />}>Active</Badge>;
      case 'idle':
        return <Badge variant="warning" size="sm" icon={<Clock className="w-3 h-3" />}>Idle</Badge>;
      case 'stale':
        return <Badge variant="neutral" size="sm" icon={<AlertCircle className="w-3 h-3" />}>Stale</Badge>;
      default:
        return <Badge variant="neutral" size="sm">Inactive</Badge>;
    }
  };

  const formatTimeSince = (date?: Date) => {
    if (!date) return 'Never';
    const seconds = Math.floor((Date.now() - date.getTime()) / 1000);
    
    if (seconds < 60) return `${seconds}s ago`;
    if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
    if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
    return `${Math.floor(seconds / 86400)}d ago`;
  };

  return (
    <main className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950">
      <div className="fixed inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-brand-900/20 via-transparent to-transparent pointer-events-none" />
      
      <Navbar connected={connected} />

      <div className="relative max-w-[1600px] mx-auto px-6 pt-32 pb-20">
        {/* Header */}
        <motion.div 
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-10"
        >
          <div className="flex items-center justify-between mb-3">
            <h1 className="text-4xl md:text-5xl font-bold tracking-tight text-white">
              Network Status
            </h1>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-900/50 border border-slate-800">
                <RefreshCw className="w-4 h-4 text-slate-400" />
                <span className="text-xs text-slate-400">Updated {formatTimeSince(lastUpdate)}</span>
              </div>
              <Badge variant="outline" size="sm">
                {networks.length} Networks
              </Badge>
            </div>
          </div>
          <p className="text-slate-400 text-lg max-w-2xl">
            Monitor all L2 networks and their data availability status in real-time
          </p>
        </motion.div>

        {/* Network Grid */}
        {loading ? (
          <div className="flex flex-col items-center justify-center h-64 gap-4">
            <div className="w-12 h-12 border-2 border-brand-500/20 border-t-brand-500 rounded-full animate-spin" />
            <div className="text-center">
              <p className="text-slate-300 font-medium">Loading network data...</p>
              <p className="text-slate-500 text-sm mt-1">Fetching real-time stats from backend</p>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {networks.map((network, index) => {
              const stats = networkStats[network.id];
              const status = getNetworkStatus(network);
              
              return (
                <motion.div
                  key={network.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.05 }}
                >
                  <Card className="h-full hover:border-brand-500/30 transition-all">
                    <div className="space-y-4">
                      {/* Header */}
                      <div className="flex items-start justify-between">
                        <div className="flex items-center gap-3">
                          <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-brand-500/10 border border-brand-500/20">
                            <Network className="w-5 h-5 text-brand-500" />
                          </div>
                          <div>
                            <h3 className="text-lg font-bold text-white">{network.name}</h3>
                            <p className="text-xs text-slate-500 font-mono">{network.id}</p>
                          </div>
                        </div>
                        {getStatusBadge(status)}
                      </div>

                      {/* Network Info */}
                      <div className="space-y-2 pt-2 border-t border-slate-800">
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-slate-400">Type</span>
                          <Badge variant="outline" size="sm">{network.type}</Badge>
                        </div>
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-slate-400">DA Type</span>
                          <Badge variant="outline" size="sm">{network.da_type}</Badge>
                        </div>
                      </div>

                      {/* Stats */}
                      {stats && (
                        <div className="space-y-3 pt-2 border-t border-slate-800">
                          <div className="flex items-center gap-2">
                            <Database className="w-4 h-4 text-slate-500" />
                            <div className="flex-1">
                              <div className="text-xs text-slate-500">Total Submissions</div>
                              <div className="text-lg font-bold text-white font-mono">
                                {stats.total_submissions?.toLocaleString() || 0}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            <Clock className="w-4 h-4 text-slate-500" />
                            <div className="flex-1">
                              <div className="text-xs text-slate-500">Last Submission</div>
                              <div className="text-sm font-medium text-white">
                                {formatTimeSince(stats.last_submission)}
                              </div>
                            </div>
                          </div>

                          {stats.avg_lag_seconds !== undefined && (
                            <div className="flex items-center gap-2">
                              <Activity className="w-4 h-4 text-slate-500" />
                              <div className="flex-1">
                                <div className="text-xs text-slate-500">Avg Lag</div>
                                <div className="text-sm font-medium text-white">
                                  {stats.avg_lag_seconds.toFixed(1)}s
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Contract Address */}
                      {network.l1_contract_address && (
                        <div className="pt-2 border-t border-slate-800">
                          <div className="text-xs text-slate-500 mb-1">L1 Contract</div>
                          <div className="text-xs font-mono text-slate-400 bg-slate-900/50 px-2 py-1 rounded truncate">
                            {network.l1_contract_address}
                          </div>
                        </div>
                      )}
                    </div>
                  </Card>
                </motion.div>
              );
            })}
          </div>
        )}

        {!loading && networks.length === 0 && (
          <div className="text-center py-20">
            <Network className="w-16 h-16 text-slate-700 mx-auto mb-4" />
            <h3 className="text-xl font-semibold text-slate-400 mb-2">No Networks Found</h3>
            <p className="text-slate-500">No L2 networks are currently configured.</p>
          </div>
        )}
      </div>
    </main>
  );
}
