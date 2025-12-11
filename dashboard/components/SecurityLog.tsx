import { useEffect, useRef } from 'react';
import { Shield, CheckCircle, AlertTriangle, AlertOctagon } from 'lucide-react';
import { Card } from './ui/Card';
import { cn } from '@/lib/utils';

interface SecurityEvent {
  blockNumber: number;
  time: string;
  status: 'SAFE' | 'WARNING' | 'CRITICAL';
  flags: string[];
}

export default function SecurityLog({ events }: { events: SecurityEvent[] }) {
  const scrollRef = useRef<HTMLDivElement>(null);

  return (
    <Card className="h-[300px] flex flex-col" title="Security Scanner Log" icon={<Shield className="w-5 h-5 text-neon-blue" />}>
      <div className="h-full overflow-y-auto space-y-2 pr-2 custom-scrollbar" ref={scrollRef}>
        {events.map((event, i) => (
          <div 
            key={i}
            className={cn(
              "flex items-start gap-3 p-2 rounded text-xs font-mono border-l-2 animate-slide-in",
              event.status === 'SAFE' ? "border-emerald-500 bg-emerald-950/10" :
              event.status === 'WARNING' ? "border-amber-500 bg-amber-950/10" :
              "border-red-500 bg-red-950/10"
            )}
          >
            <div className="mt-0.5">
              {event.status === 'SAFE' && <CheckCircle className="w-3 h-3 text-emerald-500" />}
              {event.status === 'WARNING' && <AlertTriangle className="w-3 h-3 text-amber-500" />}
              {event.status === 'CRITICAL' && <AlertOctagon className="w-3 h-3 text-red-500" />}
            </div>
            <div className="flex-1">
              <div className="flex justify-between">
                <span className={cn(
                  "font-bold",
                  event.status === 'SAFE' ? "text-emerald-400" :
                  event.status === 'WARNING' ? "text-amber-400" :
                  "text-red-400"
                )}>
                  Block #{event.blockNumber} analyzed: {event.status}
                </span>
                <span className="text-slate-500">{event.time}</span>
              </div>
              {event.flags.length > 0 && (
                <div className="mt-1 text-slate-400 pl-1 border-l border-slate-700">
                  {event.flags.map((flag, j) => (
                    <div key={j}>- {flag}</div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}
        
        {events.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full text-slate-500 gap-2">
            <Shield className="w-8 h-8 text-slate-700" />
            <p>Scanner active. Waiting for blocks...</p>
          </div>
        )}
      </div>
    </Card>
  );
}
