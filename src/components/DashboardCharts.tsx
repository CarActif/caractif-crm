import React from "react";
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, PieChart, Pie, Cell, Legend } from 'recharts';

export function DashboardLineChart({ data }: { data: { mois: string, caHt: number }[] }) {
  return (
    <div className="glass-card p-4 min-h-[220px]">
      <h3 className="font-semibold mb-2 text-slate-900">CA HT par mois</h3>
      <ResponsiveContainer width="100%" height={200}>
        <LineChart data={data} aria-label="Graphique CA HT par mois">
          <XAxis dataKey="mois" stroke="#888" fontSize={12} />
          <YAxis stroke="#888" fontSize={12} />
          <Tooltip formatter={v => v + ' € HT'} />
          <Line type="monotone" dataKey="caHt" stroke="#0a5" strokeWidth={2} dot={{ r: 3 }} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

const COLORS = ["#0a5", "#fbbf24", "#6366f1", "#ef4444", "#6b7280"];

export function DashboardPieChart({ data }: { data: { name: string, value: number }[] }) {
  return (
    <div className="glass-card p-4 min-h-[220px]">
      <h3 className="font-semibold mb-2 text-slate-900">Répartition des statuts</h3>
      <ResponsiveContainer width="100%" height={200}>
        <PieChart>
          <Pie
            data={data}
            dataKey="value"
            nameKey="name"
            cx="50%"
            cy="50%"
            outerRadius={70}
            label={({ name, percent }) => `${name} ${typeof percent === 'number' ? (percent * 100).toFixed(0) : 0}%`}
            aria-label="Répartition des statuts"
          >
            {data.map((entry, idx) => (
              <Cell key={`cell-${idx}`} fill={COLORS[idx % COLORS.length]} />
            ))}
          </Pie>
          <Tooltip formatter={v => v + ' ventes'} />
          <Legend />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}
