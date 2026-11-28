import React from "react";

export default function LastSoldListCard({ mandats = [] }) {
  const filtered = [...mandats]
    .filter(m => ["Vendu", "Archivé"].includes(m.statut) && m.date_vente)
    .sort((a, b) => new Date(b.date_vente) - new Date(a.date_vente))
    .slice(0, 5);

  function toEuro(n) {
    if (!Number.isFinite(n)) return '—';
    return n.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
  }

  return (
  <div className="glass-card p-4">
  <h3 className="font-bold text-slate-800 mb-2 text-lg">5 derniers vendus</h3>
      <div className="divide-y divide-slate-100">
        {filtered.length === 0 ? (
          <div className="glass-muted text-sm">Aucun véhicule vendu récemment.</div>
        ) : (
          filtered.map(m => (
            <div key={m.id} className="py-2 flex items-center justify-between text-xs sm:text-base transition-all duration-300 hover:bg-slate-50 rounded-lg px-1">
              <div>
                <span className="font-bold text-slate-800">{m.marque} {m.modele}</span>
                {m.finition && <span className="glass-muted ml-1">{m.finition}</span>}
              </div>
              <div className="flex items-center gap-2">
                <span className="glass-badge">
                  {new Date(m.date_vente).toLocaleDateString('fr-FR')}
                </span>
                <span className="glass-commission-chip">{toEuro(Number(m.commission_ttc))}</span>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
