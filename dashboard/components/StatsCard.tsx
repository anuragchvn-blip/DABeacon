"use client";

import { Activity, Zap, Clock, Database, TrendingUp, TrendingDown } from 'lucide-react';
import { motion } from 'framer-motion';

interface Stats {
  tps: number;
  gasPrice: string;
  lastBlockTime: string;
  blockHeight: number;
  tpsHistory?: number[];
}

export default function StatsCard({ stats }: { stats: Stats }) {
  const container = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: {
        staggerChildren: 0.1
      }
    }
  };

  const item = {
    hidden: { opacity: 0, y: 20 },
    show: { opacity: 1, y: 0 }
  };

  return (
    <motion.div 
      className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8"
      variants={container}
      initial="hidden"
      animate="show"
    >
      <motion.div variants={item}>
        <StatItem 
          icon={<Activity className="w-5 h-5" />}
          label="Transactions/sec"
          value={stats.tps.toFixed(1)}
          trend={stats.tps > 5 ? 'up' : 'stable'}
          color="brand"
          sparkline={stats.tpsHistory}
        />
      </motion.div>
      <motion.div variants={item}>
        <StatItem 
          icon={<Zap className="w-5 h-5" />}
          label="Base Fee"
          value={stats.gasPrice}
          sub="Gwei"
          color="amber"
        />
      </motion.div>
      <motion.div variants={item}>
        <StatItem 
          icon={<Clock className="w-5 h-5" />}
          label="Last Block"
          value={stats.lastBlockTime}
          color="emerald"
        />
      </motion.div>
      <motion.div variants={item}>
        <StatItem 
          icon={<Database className="w-5 h-5" />}
          label="Block Height"
          value={`#${stats.blockHeight.toLocaleString()}`}
          color="violet"
        />
      </motion.div>
    </motion.div>
  );
}

interface StatItemProps {
  icon: React.ReactNode;
  label: string;
  value: string;
  sub?: string;
  color: 'brand' | 'amber' | 'emerald' | 'violet';
  trend?: 'up' | 'down' | 'stable';
  sparkline?: number[];
}

function StatItem({ icon, label, value, sub, color, trend, sparkline }: StatItemProps) {
  const colorClasses = {
    brand: 'text-brand-500 bg-brand-500/10 border-brand-500/20',
    amber: 'text-amber-500 bg-amber-500/10 border-amber-500/20',
    emerald: 'text-accent-emerald bg-emerald-500/10 border-emerald-500/20',
    violet: 'text-accent-violet bg-violet-500/10 border-violet-500/20',
  };

  return (
    <div className="group relative overflow-hidden rounded-xl border border-slate-800 bg-slate-900/50 p-5 backdrop-blur-sm transition-all hover:border-slate-700 hover:bg-slate-900/80">
      <div className="flex items-start justify-between mb-3">
        <div className={`p-2.5 rounded-lg ${colorClasses[color]}`}>
          {icon}
        </div>
        {trend && (
          <div className="flex items-center gap-1">
            {trend === 'up' && <TrendingUp className="w-3.5 h-3.5 text-accent-emerald" />}
            {trend === 'down' && <TrendingDown className="w-3.5 h-3.5 text-accent-rose" />}
          </div>
        )}
      </div>
      <div className="space-y-1">
        <div className="text-xs font-medium text-slate-400 uppercase tracking-wide">{label}</div>
        <div className="text-2xl font-bold text-white font-mono tracking-tight">{value}</div>
        {sub && <div className="text-xs text-slate-500">{sub}</div>}
      </div>
      {sparkline && sparkline.length > 0 && (
        <div className="mt-3 h-8 w-full">
          <svg className="w-full h-full" viewBox="0 0 100 32" preserveAspectRatio="none">
            {sparkline.slice(-12).map((val, i) => {
              const maxVal = Math.max(...sparkline.slice(-12), 1);
              const height = (val / maxVal) * 28;
              const x = (i / 11) * 95;
              const barWidth = 95 / 12;
              return (
                <rect
                  key={i}
                  x={x}
                  y={32 - height}
                  width={barWidth - 1}
                  height={height}
                  className={colorClasses[color].split(' ')[1].replace('bg-', 'fill-')}
                  rx="1"
                />
              );
            })}
          </svg>
        </div>
      )}
    </div>
  );
}
