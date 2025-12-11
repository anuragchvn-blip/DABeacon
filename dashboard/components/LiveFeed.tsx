"use client";

import { useEffect, useRef } from 'react';
import { Layers, Clock, Activity, AlertCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Card } from './ui/Card';
import { Badge } from './ui/Badge';
import { cn } from '@/lib/utils';

interface Block {
  number: number;
  hash: string;
  time: string;
  txCount: number;
  gasUsed: string;
  lag: number;
  l2_id?: string;
  l2_name?: string;
  security?: {
    riskLevel: string;
  };
}

export default function LiveFeed({ blocks }: { blocks: Block[] }) {
  const scrollRef = useRef<HTMLDivElement>(null);

  return (
    <Card 
      className="h-[600px]" 
      title="Live Blocks" 
      icon={<Layers className="w-5 h-5 text-brand-500" />}
    >
      <div className="absolute inset-0 overflow-y-auto overflow-x-hidden custom-scrollbar" ref={scrollRef}>
        <div className="space-y-2.5 pr-2 pb-2">
        <AnimatePresence initial={false}>
          {blocks.map((block, index) => (
            <motion.div
              key={block.hash}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.3, delay: index * 0.02 }}
              className={cn(
                "relative group overflow-hidden rounded-lg border bg-slate-900/30 backdrop-blur-sm transition-all hover:bg-slate-800/50 hover:border-slate-700",
                block.security?.riskLevel === 'CRITICAL' 
                  ? "border-accent-rose/40 bg-red-950/10" 
                  : block.security?.riskLevel === 'WARNING' 
                  ? "border-amber-500/40 bg-amber-950/10" 
                  : "border-slate-800"
              )}
            >
              <div className="p-4">
                <div className="flex items-center justify-between mb-2.5">
                  <div className="flex items-center gap-3">
                    <div className="flex items-center justify-center w-8 h-8 rounded-md bg-brand-500/10 border border-brand-500/20">
                      <Layers className="w-4 h-4 text-brand-500" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <div className="font-mono font-bold text-lg text-white group-hover:text-brand-400 transition-colors">
                          #{block.number.toLocaleString()}
                        </div>
                        {block.l2_name && (
                          <Badge variant="outline" size="sm" className="text-xs">
                            {block.l2_name}
                          </Badge>
                        )}
                      </div>
                      <div className="text-xs text-slate-500 font-mono">
                        {block.hash.substring(0, 12)}...
                      </div>
                    </div>
                  </div>
                  {block.security && block.security.riskLevel !== 'SAFE' && (
                    <AlertCircle className={cn(
                      "w-4 h-4",
                      block.security.riskLevel === 'CRITICAL' ? "text-accent-rose" : "text-amber-500"
                    )} />
                  )}
                </div>
                
                <div className="flex items-center gap-2 flex-wrap">
                  <Badge variant="outline" size="sm" className="bg-slate-900/50">
                    <Activity className="w-3 h-3" />
                    {block.txCount} txs
                  </Badge>
                  <Badge variant="neutral" size="sm" className="bg-slate-900/50">
                    <Clock className="w-3 h-3" />
                    {block.lag}s lag
                  </Badge>
                  <span className="text-xs text-slate-500 ml-auto">{block.time}</span>
                </div>
              </div>
              
              {/* Hover effect gradient */}
              <div className="absolute inset-0 bg-gradient-to-r from-brand-500/0 via-brand-500/5 to-brand-500/0 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />
            </motion.div>
          ))}
        </AnimatePresence>
        
        {blocks.length === 0 && (
          <div className="flex flex-col items-center justify-center min-h-[500px] text-slate-500 gap-3">
            <div className="relative">
              <div className="w-12 h-12 border-2 border-brand-500/20 border-t-brand-500 rounded-full animate-spin" />
            </div>
            <p className="text-sm">Waiting for blocks...</p>
          </div>
        )}
        </div>
      </div>
    </Card>
  );
}
