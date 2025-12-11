'use client';

import { useState, useEffect } from 'react';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import Navbar from '@/components/Navbar';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';

interface Prediction {
  l2_id: string;
  l2_name: string;
  predicted_next_batch_time: string;
  predicted_cost_eth: string | null;
  predicted_cost_usd: string | null;
  confidence_score: number;
  created_at: string;
}

interface L2Network {
  id: string;
  name: string;
}

export default function PredictionsPage() {
  const [selectedL2, setSelectedL2] = useState<string>('optimism');
  const [predictions, setPredictions] = useState<Prediction[]>([]);
  const [loading, setLoading] = useState(true);
  const [l2s, setL2s] = useState<L2Network[]>([]);

  useEffect(() => {
    fetchL2s();
  }, []);

  useEffect(() => {
    if (selectedL2) {
      fetchPredictions();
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

  const fetchPredictions = async () => {
    setLoading(true);
    try {
      const response = await fetch(`http://localhost:3000/api/v1/predictions/${selectedL2}`);
      if (response.ok) {
        const data = await response.json();
        setPredictions(data);
      }
    } catch (error) {
      console.error('Error fetching predictions:', error);
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }).format(date);
  };

  const getTimeUntil = (dateStr: string) => {
    const now = new Date();
    const target = new Date(dateStr);
    const diffMs = target.getTime() - now.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    
    if (diffMins < 0) return 'Overdue';
    if (diffMins < 60) return `${diffMins}m`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours}h ${diffMins % 60}m`;
    const diffDays = Math.floor(diffHours / 24);
    return `${diffDays}d ${diffHours % 24}h`;
  };

  const getConfidenceBadge = (confidence: number) => {
    if (confidence >= 0.8) return <Badge variant="success">High Confidence</Badge>;
    if (confidence >= 0.6) return <Badge variant="warning">Medium Confidence</Badge>;
    return <Badge variant="default">Low Confidence</Badge>;
  };

  const getConfidenceColor = (confidence: number) => {
    if (confidence >= 0.8) return 'text-green-400';
    if (confidence >= 0.6) return 'text-yellow-400';
    return 'text-orange-400';
  };

  const latestPrediction = predictions[0];

  const chartData = predictions.slice(0, 10).reverse().map((p, idx) => ({
    index: idx + 1,
    confidence: ((p.confidence_score || 0) * 100).toFixed(1),
    cost_usd: p.predicted_cost_usd ? parseFloat(p.predicted_cost_usd) : null
  }));

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950">
      <Navbar />
      
      <div className="container mx-auto px-6 py-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-white mb-2">Predictive Analytics</h1>
          <p className="text-slate-400">ML-powered forecasting for batch submissions and costs</p>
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
            <p className="mt-4 text-slate-400">Loading predictions...</p>
          </div>
        ) : (
          <>
            {/* Latest Prediction */}
            {latestPrediction && (
              <Card className="bg-gradient-to-br from-brand-900/20 to-slate-800/30 backdrop-blur-sm border border-brand-500/50 mb-8">
                <div className="p-8">
                  <div className="flex items-center justify-between mb-6">
                    <h2 className="text-2xl font-bold text-white">Next Batch Prediction</h2>
                    {getConfidenceBadge(latestPrediction.confidence_score)}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div>
                      <p className="text-sm text-slate-400 mb-2">Predicted Time</p>
                      <p className="text-2xl font-bold text-white">
                        {formatDate(latestPrediction.predicted_next_batch_time)}
                      </p>
                      <p className="text-brand-400 font-medium mt-1">
                        in {getTimeUntil(latestPrediction.predicted_next_batch_time)}
                      </p>
                    </div>

                    <div>
                      <p className="text-sm text-slate-400 mb-2">Predicted Cost</p>
                      {latestPrediction.predicted_cost_usd ? (
                        <>
                          <p className="text-2xl font-bold text-white">
                            ${parseFloat(latestPrediction.predicted_cost_usd).toFixed(2)}
                          </p>
                          <p className="text-slate-500 text-sm mt-1">
                            {parseFloat(latestPrediction.predicted_cost_eth || '0').toFixed(6)} ETH
                          </p>
                        </>
                      ) : (
                        <p className="text-slate-500">Calculating...</p>
                      )}
                    </div>

                    <div>
                      <p className="text-sm text-slate-400 mb-2">Confidence</p>
                      <p className={`text-2xl font-bold ${getConfidenceColor(latestPrediction.confidence_score || 0)}`}>
                        {((latestPrediction.confidence_score || 0) * 100).toFixed(1)}%
                      </p>
                      <div className="mt-2 bg-slate-700/50 rounded-full h-2">
                        <div 
                          className="bg-brand-500 h-2 rounded-full transition-all"
                          style={{ width: `${(latestPrediction.confidence_score || 0) * 100}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </Card>
            )}

            {/* Prediction History Chart */}
            {chartData.length > 0 && (
              <Card className="bg-slate-800/30 backdrop-blur-sm border border-slate-700/50 mb-8">
                <div className="p-6">
                  <h2 className="text-xl font-bold text-white mb-6">Prediction Confidence Trend</h2>
                  <ResponsiveContainer width="100%" height={300}>
                    <LineChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                      <XAxis 
                        dataKey="index" 
                        stroke="#94a3b8"
                        label={{ value: 'Recent Predictions', position: 'insideBottom', offset: -5 }}
                      />
                      <YAxis 
                        stroke="#94a3b8" 
                        domain={[0, 100]}
                        label={{ value: 'Confidence %', angle: -90, position: 'insideLeft' }}
                      />
                      <Tooltip 
                        contentStyle={{ 
                          backgroundColor: '#1e293b', 
                          border: '1px solid #334155',
                          borderRadius: '8px'
                        }}
                      />
                      <Legend />
                      <Line 
                        type="monotone" 
                        dataKey="confidence" 
                        stroke="#0ea5e9" 
                        strokeWidth={2}
                        name="Confidence %" 
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </Card>
            )}

            {/* Recent Predictions */}
            {predictions.length > 0 ? (
              <Card className="bg-slate-800/30 backdrop-blur-sm border border-slate-700/50">
                <div className="p-6">
                  <h2 className="text-xl font-bold text-white mb-6">Recent Predictions</h2>
                  <div className="space-y-4">
                    {predictions.slice(0, 10).map((prediction, idx) => (
                      <div 
                        key={idx}
                        className="flex items-center justify-between p-4 bg-slate-700/30 rounded-lg border border-slate-600/30"
                      >
                        <div>
                          <p className="text-white font-medium">
                            {formatDate(prediction.predicted_next_batch_time)}
                          </p>
                          <p className="text-sm text-slate-400">
                            Predicted {new Date(prediction.created_at).toLocaleDateString()}
                          </p>
                        </div>
                        <div className="text-right">
                          {prediction.predicted_cost_usd && (
                            <p className="text-white font-medium">
                              ${parseFloat(prediction.predicted_cost_usd).toFixed(2)}
                            </p>
                          )}
                          <p className={`text-sm ${getConfidenceColor(prediction.confidence_score || 0)}`}>
                            {((prediction.confidence_score || 0) * 100).toFixed(1)}% confidence
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </Card>
            ) : (
              <Card className="bg-slate-800/30 backdrop-blur-sm border border-slate-700/50">
                <div className="p-12 text-center">
                  <p className="text-slate-400 text-lg">No predictions available yet.</p>
                  <p className="text-slate-500 text-sm mt-2">Predictions are generated every 5 minutes based on historical data.</p>
                </div>
              </Card>
            )}
          </>
        )}
      </div>
    </div>
  );
}
