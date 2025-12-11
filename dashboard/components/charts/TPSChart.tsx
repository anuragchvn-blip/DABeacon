"use client";

import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { Card } from '../ui/Card';
import { Activity } from 'lucide-react';

interface TPSDataPoint {
  time: string;
  tps: number;
}

interface TPSChartProps {
  data: TPSDataPoint[];
}

export default function TPSChart({ data }: TPSChartProps) {
  const maxTPS = data.length > 0 ? Math.max(...data.map(d => d.tps), 10) : 10;
  const currentTPS = data.length > 0 ? data[data.length - 1].tps : 0;

  // Ensure we have at least some data for display
  const displayData = data.length > 0 ? data : [
    { time: '00:00:00', tps: 0 },
    { time: '00:00:01', tps: 0 }
  ];

  return (
    <Card 
      className="h-[280px]" 
      title="Transactions Per Second" 
      icon={<Activity className="w-5 h-5 text-brand-500" />}
      action={
        <div className="flex items-baseline gap-2">
          <span className="text-2xl font-bold text-white font-mono">{currentTPS.toFixed(1)}</span>
          <span className="text-sm text-slate-400">TPS</span>
        </div>
      }
    >
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={displayData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
          <defs>
            <linearGradient id="tpsGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#0ea5e9" stopOpacity={0.3}/>
              <stop offset="95%" stopColor="#0ea5e9" stopOpacity={0}/>
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.3} />
          <XAxis 
            dataKey="time" 
            tick={{ fill: '#64748b', fontSize: 11 }}
            axisLine={{ stroke: '#334155' }}
          />
          <YAxis 
            tick={{ fill: '#64748b', fontSize: 11 }}
            axisLine={{ stroke: '#334155' }}
            domain={[0, maxTPS * 1.2]}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: 'rgba(15, 23, 42, 0.95)',
              border: '1px solid #334155',
              borderRadius: '8px',
              padding: '8px 12px'
            }}
            labelStyle={{ color: '#cbd5e1', fontSize: '12px' }}
            itemStyle={{ color: '#0ea5e9', fontSize: '13px', fontWeight: 'bold' }}
          />
          <Area 
            type="monotone" 
            dataKey="tps" 
            stroke="#0ea5e9" 
            strokeWidth={2}
            fill="url(#tpsGradient)" 
            animationDuration={300}
          />
        </AreaChart>
      </ResponsiveContainer>
    </Card>
  );
}
