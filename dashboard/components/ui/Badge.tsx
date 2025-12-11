import { cn } from "@/lib/utils";
import { ReactNode } from "react";

interface BadgeProps {
  children: ReactNode;
  variant?: "default" | "success" | "warning" | "danger" | "neutral" | "outline";
  className?: string;
  size?: "sm" | "md";
  icon?: ReactNode;
}

export function Badge({ children, variant = "default", className, size = "md", icon }: BadgeProps) {
  const variants = {
    default: "bg-brand-500/10 text-brand-400 border-brand-500/20",
    success: "bg-accent-emerald/10 text-accent-emerald border-emerald-500/20",
    warning: "bg-amber-500/10 text-amber-400 border-amber-500/20",
    danger: "bg-accent-rose/10 text-accent-rose border-rose-500/20",
    neutral: "bg-slate-500/10 text-slate-400 border-slate-500/20",
    outline: "bg-transparent border-slate-700 text-slate-400",
  };

  const sizes = {
    sm: "px-2 py-0.5 text-xs",
    md: "px-3 py-1 text-sm",
  };

  return (
    <span className={cn(
      "inline-flex items-center gap-1.5 rounded-full border font-medium transition-all",
      variants[variant],
      sizes[size],
      className
    )}>
      {icon && <span className="w-3 h-3 flex items-center justify-center">{icon}</span>}
      {children}
    </span>
  );
}
