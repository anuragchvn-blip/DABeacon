import { Wifi, WifiOff, Activity } from "lucide-react";
import { Badge } from "./ui/Badge";
import { cn } from "@/lib/utils";

interface NavbarProps {
  connected?: boolean;
  className?: string;
}

export function Navbar({ connected = true, className }: NavbarProps) {
  return (
    <nav className={cn("fixed top-6 left-1/2 -translate-x-1/2 z-50 w-full max-w-5xl px-4", className)}>
      <div className="glass-pill rounded-full px-6 py-3.5 flex items-center justify-between shadow-2xl">
        <div className="flex items-center gap-3">
          <div className="relative flex items-center justify-center w-9 h-9 rounded-full bg-gradient-to-br from-brand-500/20 to-brand-700/20 border border-brand-500/30">
            <Activity className="w-5 h-5 text-brand-400 animate-pulse-subtle" />
          </div>
          <div className="flex flex-col">
            <h1 className="text-base font-bold leading-none tracking-tight text-white">
              DABeacon
            </h1>
            <span className="text-xs text-slate-400">Monitor</span>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-400">
            <a href="/" className="text-slate-100 cursor-pointer hover:text-brand-400 transition-colors">Dashboard</a>
            <a href="/networks" className="cursor-pointer hover:text-brand-400 transition-colors">Networks</a>
            <a href="/leaderboard" className="cursor-pointer hover:text-brand-400 transition-colors">Leaderboard</a>
            <a href="/economics" className="cursor-pointer hover:text-brand-400 transition-colors">Economics</a>
            <a href="/predictions" className="cursor-pointer hover:text-brand-400 transition-colors">Predictions</a>
            <a href="/incidents" className="cursor-pointer hover:text-brand-400 transition-colors">Incidents</a>
          </div>
          
          <div className="h-6 w-px bg-slate-700/50 hidden md:block" />

          <Badge 
            variant={connected ? "success" : "danger"} 
            className="shadow-lg"
            icon={connected ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
          >
            {connected ? 'Live' : 'Offline'}
          </Badge>
        </div>
      </div>
    </nav>
  );
}

export default Navbar;
