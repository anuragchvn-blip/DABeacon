import { cn } from "@/lib/utils";
import { ReactNode } from "react";

interface CardProps {
  children: ReactNode;
  className?: string;
  title?: string;
  icon?: ReactNode;
  action?: ReactNode;
}

export function Card({ children, className, title, icon, action }: CardProps) {
  return (
    <div className={cn(
      "glass-panel rounded-xl p-6 transition-all duration-300 hover:border-slate-700/50 flex flex-col",
      className
    )}>
      {(title || icon || action) && (
        <div className="flex justify-between items-center mb-5 flex-shrink-0">
          <div className="flex items-center gap-2.5">
            {icon && <div className="flex-shrink-0">{icon}</div>}
            {title && <h2 className="text-base font-semibold text-white tracking-tight">{title}</h2>}
          </div>
          {action && <div>{action}</div>}
        </div>
      )}
      <div className="relative flex-1 min-h-0">
        {children}
      </div>
    </div>
  );
}
