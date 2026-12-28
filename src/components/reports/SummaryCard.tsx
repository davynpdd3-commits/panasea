import type { ReactNode } from "react";
import { MotionCard } from "@/components/ui/motion-card";

interface SummaryCardProps {
  title: string;
  value: string;
  subtitle?: string;
  icon?: ReactNode;
}

export default function SummaryCard({ title, value, subtitle, icon }: SummaryCardProps) {
  return (
    <MotionCard className="rounded-lg border bg-surface p-4 hover:border-coffee-200">
      <div className="flex items-center justify-between gap-2 text-sm font-medium">
        <span>{title}</span>
        <span className="text-coffee-600">{icon}</span>
      </div>
      <p className="my-2 break-words text-xl font-semibold tabular-nums tracking-tight">{value}</p>
      {subtitle && <p className="text-xs text-ink-muted">{subtitle}</p>}
    </MotionCard>
  );
}
