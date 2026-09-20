import React from 'react';

interface SummaryCardProps {
  title: string;
  value: string;
  subtitle?: string;
  icon?: React.ReactNode;
}

export default function SummaryCard({ title, value, subtitle, icon }: SummaryCardProps) {
  return (
    <div className="bg-surface rounded-xl border border-border p-5 shadow-subtle hover:border-coffee-200 transition-all">
      <div className="flex items-start justify-between">
        <div className="space-y-1">
          <p className="text-xs font-semibold text-ink-muted uppercase tracking-wider">{title}</p>
          <p className="text-2xl font-display font-bold text-ink tracking-tight mt-1">{value}</p>
          {subtitle && <p className="text-xs text-ink-subtle mt-0.5">{subtitle}</p>}
        </div>
        {icon && (
          <div className="p-2.5 rounded-lg bg-coffee-50 text-coffee-700 shrink-0">
            {icon}
          </div>
        )}
      </div>
    </div>
  );
}
