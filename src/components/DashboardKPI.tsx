import React from "react";

interface DashboardKPIProps {
  label: string;
  value: string | number;
  textClass?: string;
  valueClass?: string;
}

export function DashboardKPI({ label, value, textClass = "text-slate-600", valueClass = "text-emerald-700" }: DashboardKPIProps) {
  return (
    <div className="glass-kpi items-start text-left" tabIndex={0} aria-label={label + ' ' + value}>
      <span className={`text-xs sm:text-sm font-semibold ${textClass}`}>{label}</span>
      <span className={`text-2xl sm:text-3xl font-extrabold ${valueClass}`}>{value}</span>
    </div>
  );
}
