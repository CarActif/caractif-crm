import React from "react";

export default function StockListCard({ mandats = [] }) {
  const filtered = mandats.filter(m => ["Mandat signé", "Publié", "Sous offre"].includes(m.statut));

  function toEuro(n) {
    if (!Number.isFinite(n)) return '—';
    return n.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
  }

  return (
  <div className="glass-card p-4">
  <h3 className="font-bold text-slate-800 mb-2 text-lg">Véhicules en stock</h3>
      <div className="max-h-96 overflow-auto divide-y divide-slate-100">
        {filtered.length === 0 ? (
          <div className="glass-muted text-sm">Aucun mandat en stock.</div>
        ) : (
          filtered.map(m => (
            <div key={m.id} className="glass-row py-2 flex items-center justify-between text-xs sm:text-base">
              <div>
                <span className="font-bold text-slate-800">{m.marque} {m.modele}</span>
                {m.finition && <span className="glass-muted ml-1">{m.finition}</span>}
              </div>
              <div className="flex items-center gap-2">
                <span className="glass-badge">
                  {m.statut}
                </span>
                <span className="text-slate-600 font-bold" title="Prix affiché TTC">{toEuro(Number(m.prix_affiche))}</span>
                <span className="glass-commission-chip" title="Commission TTC">{toEuro(Number(m.commission_ttc))}</span>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
