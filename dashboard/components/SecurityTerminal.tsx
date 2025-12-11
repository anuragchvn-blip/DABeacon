"use client";

import { useEffect, useRef } from 'react';
import { Shield, CheckCircle, AlertTriangle, XCircle, Terminal } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Card } from './ui/Card';
import { cn } from '@/lib/utils';

interface SecurityEvent {
  blockNumber: number;
  time: string;
  status: 'SAFE' | 'WARNING' | 'CRITICAL';
  flags: string[];
}

export default function SecurityTerminal({ events }: { events: SecurityEvent[] }) {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = 0;
    }
  }, [events]);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'SAFE': return 'text-accent-emerald';
      case 'WARNING': return 'text-amber-500';
      case 'CRITICAL': return 'text-accent-rose';
      default: return 'text-slate-400';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'SAFE': return <CheckCircle className="w-3.5 h-3.5" />;
      case 'WARNING': return <AlertTriangle className="w-3.5 h-3.5" />;
      case 'CRITICAL': return <XCircle className="w-3.5 h-3.5" />;
      default: return null;
    }
  };

  const getStatusBg = (status: string) => {
    switch (status) {
      case 'SAFE': return 'border-l-accent-emerald/50 bg-emerald-950/10';
      case 'WARNING': return 'border-l-amber-500/50 bg-amber-950/10';
      case 'CRITICAL': return 'border-l-accent-rose/50 bg-red-950/10';
      default: return 'border-l-slate-700';
    }
  };

  return (
    <Card 
      className="h-[320px] font-mono" 
      title="Security Scanner" 
      icon={<Shield className="w-5 h-5 text-brand-500" />}
      action={
        <div className="flex items-center gap-2 px-2.5 py-1 rounded-md bg-slate-900/50 border border-slate-700">
          <div className="w-2 h-2 rounded-full bg-accent-emerald animate-pulse-subtle" />
          <span className="text-xs text-slate-400">Active</span>
        </div>
      }
    >
      <div className="absolute inset-0 overflow-y-auto overflow-x-hidden custom-scrollbar" ref={scrollRef}>
        <div className="space-y-1.5 pr-2 pb-2">
          <AnimatePresence initial={false}>
            {events.map((event, i) => (
              <motion.div
                key={`${event.blockNumber}-${i}`}
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.2 }}
                className={cn(
                  "overflow-hidden rounded-md border-l-2 bg-slate-900/30 backdrop-blur-sm",
                  getStatusBg(event.status)
                )}
              >
                <div className="p-3">
                  <div className="flex items-start gap-3">
                    <div className={cn("mt-0.5", getStatusColor(event.status))}>
                      {getStatusIcon(event.status)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2 mb-1">
                        <div className="flex items-center gap-2">
                          <span className={cn("text-xs font-bold", getStatusColor(event.status))}>
                            {event.status}
                          </span>
                          <span className="text-xs text-slate-500">
                            Block #{event.blockNumber}
                          </span>
                        </div>
                        <span className="text-[10px] text-slate-600 whitespace-nowrap">{event.time}</span>
                      </div>
                      {event.flags.length > 0 && (
                        <div className="mt-2 space-y-1">
                          {event.flags.map((flag, j) => (
                            <div key={j} className="flex items-start gap-2 text-xs text-slate-400">
                              <Terminal className="w-3 h-3 mt-0.5 text-slate-600 flex-shrink-0" />
                              <span className="break-all">{flag}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
        
        {events.length === 0 && (
          <div className="flex flex-col items-center justify-center min-h-[250px] text-slate-500 gap-3">
            <Shield className="w-10 h-10 text-slate-700" />
            <div className="text-center">
              <p className="text-sm font-semibold">Scanner Active</p>
              <p className="text-xs text-slate-600 mt-1">Monitoring for security events...</p>
            </div>
          </div>
        )}
      </div>
    </Card>
  );
}
