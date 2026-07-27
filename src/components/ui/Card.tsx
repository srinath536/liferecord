import { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface CardProps {
  children: ReactNode;
  className?: string;
}

export default function Card({ children, className }: CardProps) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-border/60 bg-white p-8 shadow-lg shadow-slate-200/50",
        className
      )}
    >
      {children}
    </div>
  );
}
