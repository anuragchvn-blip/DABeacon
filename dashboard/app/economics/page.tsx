'use client';

import { useState, useEffect } from 'react';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import Navbar from '@/components/Navbar';
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';

interface CostData {
  l2_id: string;
  l2_name: string;
  total_cost_eth: string;
  total_cost_usd: string;
  total_submissions: number;
  avg_cost_per_kb_usd: string;
  efficiency_rank: number;
}

interface L2CostComparison {
  l2_id: string;
  l2_name: string;
  total_cost_usd: number;
  avg_cost_per_kb: number;
  total_batches: number;
}

interface L2Network {
  id: string;
  name: string;
}

export default function EconomicsPage() {
  const [selectedL2, setSelectedL2] = useState<string>('optimism');
  const [costData, setCostData] = useState<CostData | null>(null);
  const [comparison, setComparison] = useState<L2CostComparison[]>([]);
  const [loading, setLoading] = useState(true);
  const [l2s, setL2s] = useState<L2Network[]>([]);

  useEffect(() => {
    fetchL2s();
  }, []);

  useEffect(() => {
    if (selectedL2) {
      fetchEconomics();
    }
  }, [selectedL2]);

  const fetchL2s = async () => {
    try {
      const response = await fetch('http://localhost:3000/l2s');
      const data = await response.json();
      setL2s(data);
      if (data.length > 0 && !selectedL2) {
        setSelectedL2(data[0].id);
      }
    } catch (error) {
      console.error('Error fetching L2s:', error);
    }
  };

  const fetchEconomics = async () => {
    setLoading(true);
    try {
      const [costRes, comparisonRes] = await Promise.all([
        fetch(`http://localhost:3000/api/v1/economics/${selectedL2}`),
        fetch('http://localhost:3000/api/v1/economics/comparison')
      ]);

      if (costRes.ok) {
        const costData = await costRes.json();
        setCostData(costData);
      }

      if (comparisonRes.ok) {
        const comparisonData = await comparisonRes.json();
        setComparison(comparisonData);
      }
    } catch (error) {
      console.error('Error fetching economics:', error);
    } finally {
      setLoading(false);
    }
  };

  const formatCurrency = (value: string | number) => {
    const num = typeof value === 'string' ? parseFloat(value) : value;
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(num);
  };

  const formatETH = (value: string | number) => {
    const num = typeof value === 'string' ? parseFloat(value) : value;
    return `${num.toFixed(6)} ETH`;
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950">
      <Navbar />
      
      <div className="container mx-auto px-6 py-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-white mb-2">Economic Analytics</h1>
          <p className="text-slate-400">Real-time cost tracking and efficiency metrics for L2 data availability</p>
        </div>

        {/* L2 Selector */}
        <div className="mb-6">
          <label className="block text-sm font-medium text-slate-300 mb-2">Select L2 Network</label>
          <select
            value={selectedL2}
            onChange={(e) => setSelectedL2(e.target.value)}
            className="bg-slate-800/50 border border-slate-700 text-white rounded-lg px-4 py-2 w-full md:w-64 focus:outline-none focus:ring-2 focus:ring-brand-500"
          >
            {l2s && l2s.length > 0 ? (
              l2s.map((l2) => (
                <option key={l2.id} value={l2.id}>
                  {l2.name}
                </option>
              ))
            ) : (
              <option value="">Loading L2s...</option>
            )}
          </select>
        </div>

        {loading ? (
          <div className="text-center py-20">
            <div className="inline-block h-12 w-12 animate-spin rounded-full border-4 border-solid border-brand-500 border-r-transparent"></div>
            <p className="mt-4 text-slate-400">Loading economics data...</p>
          </div>
        ) : (
          <>
            {/* Cost Overview Cards */}
            {costData && (
              <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
                <Card className="bg-slate-800/30 backdrop-blur-sm border border-slate-700/50">
                  <div className="p-6">
                    <p className="text-sm text-slate-400 mb-1">Total Cost (USD)</p>
                    <p className="text-2xl font-bold text-white">{formatCurrency(costData.total_cost_usd || '0')}</p>
                    <p className="text-xs text-slate-500 mt-1">{formatETH(costData.total_cost_eth || '0')}</p>
                  </div>
                </Card>

                <Card className="bg-slate-800/30 backdrop-blur-sm border border-slate-700/50">
                  <div className="p-6">
                    <p className="text-sm text-slate-400 mb-1">Avg Cost per KB</p>
                    <p className="text-2xl font-bold text-white">{formatCurrency(costData.avg_cost_per_kb_usd || '0')}</p>
                    <Badge variant={parseFloat(costData.avg_cost_per_kb_usd || '0') < 0.01 ? 'success' : 'warning'} className="mt-2">
                      {parseFloat(costData.avg_cost_per_kb_usd || '0') < 0.01 ? 'Efficient' : 'Moderate'}
                    </Badge>
                  </div>
                </Card>

                <Card className="bg-slate-800/30 backdrop-blur-sm border border-slate-700/50">
                  <div className="p-6">
                    <p className="text-sm text-slate-400 mb-1">Total Batches</p>
                    <p className="text-2xl font-bold text-white">{(costData.total_submissions || 0).toLocaleString()}</p>
                  </div>
                </Card>

                <Card className="bg-slate-800/30 backdrop-blur-sm border border-slate-700/50">
                  <div className="p-6">
                    <p className="text-sm text-slate-400 mb-1">Efficiency Rank</p>
                    <p className="text-2xl font-bold text-brand-400">#{costData.efficiency_rank || 'N/A'}</p>
                    <p className="text-xs text-slate-500 mt-1">Among all L2s</p>
                  </div>
                </Card>
              </div>
            )}

            {/* L2 Cost Comparison */}
            {comparison && comparison.length > 0 && (
              <Card className="bg-slate-800/30 backdrop-blur-sm border border-slate-700/50 mb-8">
                <div className="p-6">
                  <h2 className="text-xl font-bold text-white mb-6">L2 Cost Comparison</h2>
                  <ResponsiveContainer width="100%" height={400}>
                    <BarChart data={comparison}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                      <XAxis dataKey="l2_name" stroke="#94a3b8" />
                      <YAxis stroke="#94a3b8" />
                      <Tooltip 
                        contentStyle={{ 
                          backgroundColor: '#1e293b', 
                          border: '1px solid #334155',
                          borderRadius: '8px'
                        }}
                        formatter={(value: any) => formatCurrency(value || 0)}
                      />
                      <Legend />
                      <Bar dataKey="total_cost_usd" fill="#0ea5e9" name="Total Cost (USD)" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Card>
            )}

            {/* Efficiency Comparison */}
            {comparison && comparison.length > 0 && (
              <Card className="bg-slate-800/30 backdrop-blur-sm border border-slate-700/50">
                <div className="p-6">
                  <h2 className="text-xl font-bold text-white mb-6">Cost Efficiency (USD per KB)</h2>
                  <ResponsiveContainer width="100%" height={400}>
                    <BarChart data={comparison}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                      <XAxis dataKey="l2_name" stroke="#94a3b8" />
                      <YAxis stroke="#94a3b8" />
                      <Tooltip 
                        contentStyle={{ 
                          backgroundColor: '#1e293b', 
                          border: '1px solid #334155',
                          borderRadius: '8px'
                        }}
                        formatter={(value: any) => formatCurrency(value || 0)}
                      />
                      <Legend />
                      <Bar dataKey="avg_cost_per_kb" fill="#10b981" name="Avg Cost per KB (USD)" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Card>
            )}

            {!costData && (!comparison || comparison.length === 0) && (
              <Card className="bg-slate-800/30 backdrop-blur-sm border border-slate-700/50">
                <div className="p-12 text-center">
                  <p className="text-slate-400 text-lg">No economic data available yet.</p>
                  <p className="text-slate-500 text-sm mt-2">Data will appear once batch submissions are processed.</p>
                </div>
              </Card>
            )}
          </>
        )}
      </div>
    </div>
  );
}
