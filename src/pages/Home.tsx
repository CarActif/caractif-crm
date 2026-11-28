import React from "react";
import { ttcVersHt, TVA_RATE } from "../lib/commission";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts';

const ventes = [
  { id: 1, ttc: 1490, statut: "Vendu", date: "2025-07-01", agent: "Alice", produit: "A" },
  { id: 2, ttc: 1490, statut: "Vendu", date: "2025-08-10", agent: "Bob", produit: "B" },
  { id: 3, ttc: 1490, statut: "Publié", date: "2025-08-12", agent: "Alice", produit: "A" },
  { id: 4, ttc: 3000, statut: "Vendu", date: "2025-08-15", agent: "Alice", produit: "C" },
  { id: 5, ttc: 8000, statut: "Archivé", date: "2025-08-16", agent: "Bob", produit: "B" },
  { id: 6, ttc: 2000, statut: "Vendu", date: "2025-06-20", agent: "Alice", produit: "A" },
];

const caParMois = (() => {
  const moisLabels = ["Jan", "Fév", "Mar", "Avr", "Mai", "Juin", "Juil", "Août", "Sep", "Oct", "Nov", "Déc"];
  const moisData = Array(12).fill(0).map((_, i) => ({ mois: moisLabels[i], caHt: 0 }));
  ventes.forEach(v => {
    if (v.statut === "Vendu") {
      const d = new Date(v.date);
      const idx = d.getMonth();
      moisData[idx].caHt += ttcVersHt(v.ttc);
    }
  });
  return moisData;
})();

const statutsData = (() => {
  const statuts: Record<string, number> = {};
  ventes.forEach(v => { statuts[v.statut] = (statuts[v.statut] || 0) + 1; });
  return Object.entries(statuts).map(([name, value]) => ({ name, value }));
})();

const COLORS = ["#0a5", "#fbbf24", "#6366f1", "#ef4444", "#6b7280"];

export default function Home() {
  const now = new Date();
  const mois = now.getMonth();
  const ventesMois = ventes.filter(v => new Date(v.date).getMonth() === mois && v.statut === "Vendu");
  const totalCommissionTtc = ventesMois.reduce((sum, v) => sum + v.ttc, 0);
  const totalCaHt = ventesMois.reduce((sum, v) => sum + ttcVersHt(v.ttc), 0);
  const nbVentes = ventesMois.length;
  const ticketMoyenHt = nbVentes ? +(totalCaHt / nbVentes).toFixed(2) : 0;
  const tauxTransfo = ventes.filter(v => v.statut === "Vendu").length / ventes.length * 100;

  return (
    <main className="glass-page glass-page-inner">
      <h1 className="glass-heading mb-4">Tableau de bord</h1>
      <p className="text-sm glass-muted mb-4">TVA {(TVA_RATE * 100).toFixed(0)} % — CA HT = somme commissions HT</p>
      <section className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">
        <KPI label="CA HT du mois" value={totalCaHt + " €"} />
        <KPI label="Commissions TTC (mois)" value={totalCommissionTtc + " €"} />
        <KPI label="Ventes" value={nbVentes} />
        <KPI label="Ticket moyen HT" value={ticketMoyenHt + " €"} />
        <KPI label="Tx transformation" value={tauxTransfo.toFixed(1) + "%"} />
      </section>
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
        <div className="glass-card p-4 min-h-[220px]">
          <h3 className="font-semibold mb-2 text-slate-900">CA HT par mois</h3>
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={caParMois} aria-label="Graphique CA HT par mois">
              <XAxis dataKey="mois" stroke="#888" fontSize={12} />
              <YAxis stroke="#888" fontSize={12} />
              <Tooltip formatter={v => v + ' € HT'} />
              <Line type="monotone" dataKey="caHt" stroke="#0a5" strokeWidth={2} dot={{ r: 3 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
        <div className="glass-card p-4 min-h-[220px]">
          <h3 className="font-semibold mb-2 text-slate-900">Répartition des statuts</h3>
          <ResponsiveContainer width="100%" height={200}>
            <PieChart>
              <Pie
                data={statutsData}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="50%"
                outerRadius={70}
                label={({ name, percent }) => `${name} ${typeof percent === 'number' ? (percent * 100).toFixed(0) : 0}%`}
              >
                {statutsData.map((entry, idx) => (
                  <Cell key={`cell-${idx}`} fill={COLORS[idx % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip formatter={v => v + ' ventes'} />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </section>
      <section>
        <h2 className="text-lg font-semibold mb-2">Dernières ventes</h2>
        <table className="glass-table glass-card overflow-hidden">
          <thead>
            <tr>
              <th>Date</th>
              <th>Produit</th>
              <th>Agent</th>
              <th>Commission TTC</th>
              <th>Commission HT</th>
            </tr>
          </thead>
          <tbody>
            {ventesMois.map(v => (
              <tr key={v.id} className="glass-table-row">
                <td>{v.date}</td>
                <td>{v.produit}</td>
                <td>{v.agent}</td>
                <td>{v.ttc} €</td>
                <td>{ttcVersHt(v.ttc)} €</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </main>
  );
}

function KPI({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="glass-kpi" tabIndex={0} aria-label={label + ' ' + value}>
      <div className="text-xs glass-muted mb-1">{label}</div>
      <div className="glass-kpi-value">{value}</div>
    </div>
  );
}
