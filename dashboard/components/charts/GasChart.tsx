"use client";

import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { Card } from '../ui/Card';
import { Zap } from 'lucide-react';

interface GasDataPoint {
  time: string;
  gasPrice: number;
}

interface GasChartProps {
  data: GasDataPoint[];
}

export default function GasChart({ data }: GasChartProps) {
  const currentGas = data.length > 0 ? data[data.length - 1].gasPrice : 0;

  // Ensure we have at least some data for display
  const displayData = data.length > 0 ? data : [
    { time: '00:00:00', gasPrice: 0 },
    { time: '00:00:01', gasPrice: 0 }
  ];

  return (
    <Card 
      className="h-[280px]" 
      title="Base Fee Trend" 
      icon={<Zap className="w-5 h-5 text-amber-500" />}
      action={
        <div className="flex items-baseline gap-2">
          <span className="text-2xl font-bold text-white font-mono">{currentGas.toFixed(2)}</span>
          <span className="text-sm text-slate-400">Gwei</span>
        </div>
      }
    >
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={displayData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.3} />
          <XAxis 
            dataKey="time" 
            tick={{ fill: '#64748b', fontSize: 11 }}
            axisLine={{ stroke: '#334155' }}
          />
          <YAxis 
            tick={{ fill: '#64748b', fontSize: 11 }}
            axisLine={{ stroke: '#334155' }}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: 'rgba(15, 23, 42, 0.95)',
              border: '1px solid #334155',
              borderRadius: '8px',
              padding: '8px 12px'
            }}
            labelStyle={{ color: '#cbd5e1', fontSize: '12px' }}
            itemStyle={{ color: '#f59e0b', fontSize: '13px', fontWeight: 'bold' }}
          />
          <Line 
            type="monotone" 
            dataKey="gasPrice" 
            stroke="#f59e0b" 
            strokeWidth={2}
            dot={false}
            animationDuration={300}
          />
        </LineChart>
      </ResponsiveContainer>
    </Card>
  );
}
