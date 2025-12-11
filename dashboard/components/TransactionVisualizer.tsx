"use client";

import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Card } from './ui/Card';
import { ArrowRight, Zap, TrendingUp } from 'lucide-react';
import { Badge } from './ui/Badge';

interface Transaction {
  hash: string;
  from: string;
  to: string;
  value: string;
}

export default function TransactionVisualizer({ transactions }: { transactions: Transaction[] }) {
  const [visibleTxs, setVisibleTxs] = useState<Transaction[]>([]);

  useEffect(() => {
    if (transactions.length > 0) {
      setVisibleTxs(prev => [...transactions, ...prev].slice(0, 12));
    }
  }, [transactions]);

  return (
    <Card 
      className="h-[600px]" 
      title="Transaction Stream" 
      icon={<Zap className="w-5 h-5 text-brand-500" />}
      action={
        <Badge variant="outline" size="sm" className="bg-slate-900/50">
          {visibleTxs.length} recent
        </Badge>
      }
    >
      <div className="absolute inset-0 overflow-y-auto overflow-x-hidden custom-scrollbar">
        <div className="space-y-2.5 pr-2 pb-2">
        <AnimatePresence initial={false}>
          {visibleTxs.map((tx, i) => (
            <motion.div
              key={tx.hash + i}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.3, delay: i * 0.02 }}
              className="group relative overflow-hidden rounded-lg border border-slate-800 bg-slate-900/30 backdrop-blur-sm p-4 hover:bg-slate-800/50 hover:border-slate-700 transition-all"
            >
              <div className="flex items-center gap-4">
                <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-brand-500/10 border border-brand-500/20 flex-shrink-0">
                  <Zap className="w-5 h-5 text-brand-500" />
                </div>
                
                <div className="flex-1 min-w-0 space-y-2.5">
                  <div className="flex items-center gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="text-[10px] text-slate-500 uppercase tracking-wide mb-1">From</div>
                      <div className="text-xs font-mono text-slate-300 bg-slate-900/50 px-2 py-1 rounded truncate">
                        {tx.from.substring(0, 12)}...
                      </div>
                    </div>
                    
                    <ArrowRight className="w-4 h-4 text-slate-600 flex-shrink-0" />
                    
                    <div className="flex-1 min-w-0">
                      <div className="text-[10px] text-slate-500 uppercase tracking-wide mb-1">To</div>
                      <div className="text-xs font-mono text-slate-300 bg-slate-900/50 px-2 py-1 rounded truncate">
                        {tx.to ? tx.to.substring(0, 12) + '...' : 'Contract'}
                      </div>
                    </div>
                  </div>
                  
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-mono text-slate-600 truncate">
                      {tx.hash.substring(0, 16)}...
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="text-sm font-bold text-white whitespace-nowrap">
                        {parseFloat(tx.value).toFixed(4)} <span className="text-slate-500 text-xs font-normal">ETH</span>
                      </div>
                      {parseFloat(tx.value) > 10 && (
                        <Badge variant="warning" size="sm">
                          <TrendingUp className="w-3 h-3" />
                          High
                        </Badge>
                      )}
                    </div>
                  </div>
                </div>
              </div>
              
              {/* Hover effect */}
              <div className="absolute inset-0 bg-gradient-to-r from-brand-500/0 via-brand-500/5 to-brand-500/0 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />
            </motion.div>
          ))}
        </AnimatePresence>
        
        {visibleTxs.length === 0 && (
          <div className="flex flex-col items-center justify-center min-h-[500px] text-slate-500 gap-3">
            <Zap className="w-10 h-10 text-slate-700" />
            <div className="text-center">
              <p className="text-sm font-semibold">Transaction Stream</p>
              <p className="text-xs text-slate-600 mt-1">Waiting for transactions...</p>
            </div>
          </div>
        )}
        </div>
      </div>
    </Card>
  );
}
