'use client';

import { useState, useEffect } from 'react';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import Navbar from '@/components/Navbar';

interface LeaderboardEntry {
  l2_id: string;
  l2_name: string;
  overall_score: number;
  overall_rank: number;
  speed_score: number;
  speed_rank: number;
  reliability_score: number;
  reliability_rank: number;
  efficiency_score: number;
  efficiency_rank: number;
  avg_lag_seconds: number;
  da_availability_percent: number;
  avg_cost_per_kb_usd: number;
  total_batches: number;
}

export default function LeaderboardPage() {
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [sortBy, setSortBy] = useState<'overall' | 'speed' | 'reliability' | 'efficiency'>('overall');

  useEffect(() => {
    fetchLeaderboard();
    const interval = setInterval(fetchLeaderboard, 30000); // Refresh every 30s
    return () => clearInterval(interval);
  }, []);

  const fetchLeaderboard = async () => {
    try {
      const response = await fetch('http://localhost:3000/api/v1/leaderboard');
      if (response.ok) {
        const data = await response.json();
        setLeaderboard(data);
      }
    } catch (error) {
      console.error('Error fetching leaderboard:', error);
    } finally {
      setLoading(false);
    }
  };

  const getSortedLeaderboard = () => {
    const sorted = [...leaderboard];
    switch (sortBy) {
      case 'speed':
        return sorted.sort((a, b) => a.speed_rank - b.speed_rank);
      case 'reliability':
        return sorted.sort((a, b) => a.reliability_rank - b.reliability_rank);
      case 'efficiency':
        return sorted.sort((a, b) => a.efficiency_rank - b.efficiency_rank);
      default:
        return sorted.sort((a, b) => a.overall_rank - b.overall_rank);
    }
  };

  const getRankBadge = (rank: number) => {
    if (rank === 1) return <Badge variant="success">🥇 #{rank}</Badge>;
    if (rank === 2) return <Badge variant="warning">🥈 #{rank}</Badge>;
    if (rank === 3) return <Badge variant="warning">🥉 #{rank}</Badge>;
    return <Badge variant="default">#{rank}</Badge>;
  };

  const getScoreColor = (score: number) => {
    if (score >= 80) return 'text-green-400';
    if (score >= 60) return 'text-yellow-400';
    if (score >= 40) return 'text-orange-400';
    return 'text-red-400';
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950">
      <Navbar />
      
      <div className="container mx-auto px-6 py-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-white mb-2">L2 Performance Leaderboard</h1>
          <p className="text-slate-400">Multi-dimensional rankings based on speed, reliability, and efficiency</p>
        </div>

        {/* Sort Options */}
        <div className="mb-6 flex flex-wrap gap-3">
          <button
            onClick={() => setSortBy('overall')}
            className={`px-4 py-2 rounded-lg font-medium transition-colors ${
              sortBy === 'overall'
                ? 'bg-brand-500 text-white'
                : 'bg-slate-800/50 text-slate-300 hover:bg-slate-700/50'
            }`}
          >
            Overall Ranking
          </button>
          <button
            onClick={() => setSortBy('speed')}
            className={`px-4 py-2 rounded-lg font-medium transition-colors ${
              sortBy === 'speed'
                ? 'bg-brand-500 text-white'
                : 'bg-slate-800/50 text-slate-300 hover:bg-slate-700/50'
            }`}
          >
            Speed
          </button>
          <button
            onClick={() => setSortBy('reliability')}
            className={`px-4 py-2 rounded-lg font-medium transition-colors ${
              sortBy === 'reliability'
                ? 'bg-brand-500 text-white'
                : 'bg-slate-800/50 text-slate-300 hover:bg-slate-700/50'
            }`}
          >
            Reliability
          </button>
          <button
            onClick={() => setSortBy('efficiency')}
            className={`px-4 py-2 rounded-lg font-medium transition-colors ${
              sortBy === 'efficiency'
                ? 'bg-brand-500 text-white'
                : 'bg-slate-800/50 text-slate-300 hover:bg-slate-700/50'
            }`}
          >
            Efficiency
          </button>
        </div>

        {loading ? (
          <div className="text-center py-20">
            <div className="inline-block h-12 w-12 animate-spin rounded-full border-4 border-solid border-brand-500 border-r-transparent"></div>
            <p className="mt-4 text-slate-400">Loading leaderboard...</p>
          </div>
        ) : leaderboard.length > 0 ? (
          <div className="space-y-4">
            {getSortedLeaderboard().map((entry, index) => (
              <Card key={entry.l2_id} className="bg-slate-800/30 backdrop-blur-sm border border-slate-700/50 hover:border-brand-500/50 transition-all">
                <div className="p-6">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-4">
                      {sortBy === 'overall' && getRankBadge(entry.overall_rank || 0)}
                      {sortBy === 'speed' && getRankBadge(entry.speed_rank || 0)}
                      {sortBy === 'reliability' && getRankBadge(entry.reliability_rank || 0)}
                      {sortBy === 'efficiency' && getRankBadge(entry.efficiency_rank || 0)}
                      <h3 className="text-xl font-bold text-white">{entry.l2_name}</h3>
                    </div>
                    <div className="text-right">
                      <p className="text-sm text-slate-400">Overall Score</p>
                      <p className={`text-2xl font-bold ${getScoreColor(entry.overall_score || 0)}`}>
                        {(entry.overall_score || 0).toFixed(1)}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                    {/* Speed */}
                    <div>
                      <p className="text-sm text-slate-400 mb-2">Speed Score</p>
                      <div className="flex items-center gap-2">
                        <div className="flex-1 bg-slate-700/50 rounded-full h-2">
                          <div 
                            className="bg-blue-500 h-2 rounded-full transition-all"
                            style={{ width: `${entry.speed_score || 0}%` }}
                          />
                        </div>
                        <span className="text-white font-medium">{(entry.speed_score || 0).toFixed(0)}</span>
                      </div>
                      <p className="text-xs text-slate-500 mt-1">Rank: #{entry.speed_rank || 'N/A'}</p>
                      <p className="text-xs text-slate-500">Avg lag: {(entry.avg_lag_seconds || 0).toFixed(1)}s</p>
                    </div>

                    {/* Reliability */}
                    <div>
                      <p className="text-sm text-slate-400 mb-2">Reliability Score</p>
                      <div className="flex items-center gap-2">
                        <div className="flex-1 bg-slate-700/50 rounded-full h-2">
                          <div 
                            className="bg-green-500 h-2 rounded-full transition-all"
                            style={{ width: `${entry.reliability_score || 0}%` }}
                          />
                        </div>
                        <span className="text-white font-medium">{(entry.reliability_score || 0).toFixed(0)}</span>
                      </div>
                      <p className="text-xs text-slate-500 mt-1">Rank: #{entry.reliability_rank || 'N/A'}</p>
                      <p className="text-xs text-slate-500">Availability: {(entry.da_availability_percent || 0).toFixed(1)}%</p>
                    </div>

                    {/* Efficiency */}
                    <div>
                      <p className="text-sm text-slate-400 mb-2">Efficiency Score</p>
                      <div className="flex items-center gap-2">
                        <div className="flex-1 bg-slate-700/50 rounded-full h-2">
                          <div 
                            className="bg-purple-500 h-2 rounded-full transition-all"
                            style={{ width: `${entry.efficiency_score || 0}%` }}
                          />
                        </div>
                        <span className="text-white font-medium">{(entry.efficiency_score || 0).toFixed(0)}</span>
                      </div>
                      <p className="text-xs text-slate-500 mt-1">Rank: #{entry.efficiency_rank || 'N/A'}</p>
                      <p className="text-xs text-slate-500">Cost: ${(entry.avg_cost_per_kb_usd || 0).toFixed(4)}/KB</p>
                    </div>

                    {/* Activity */}
                    <div>
                      <p className="text-sm text-slate-400 mb-2">Activity</p>
                      <p className="text-2xl font-bold text-white">{entry.total_batches || 0}</p>
                      <p className="text-xs text-slate-500 mt-1">Total batches</p>
                    </div>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        ) : (
          <Card className="bg-slate-800/30 backdrop-blur-sm border border-slate-700/50">
            <div className="p-12 text-center">
              <p className="text-slate-400 text-lg">No leaderboard data available yet.</p>
              <p className="text-slate-500 text-sm mt-2">Leaderboard is computed daily at 00:05 UTC.</p>
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}
