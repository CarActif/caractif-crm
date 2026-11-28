import { useEffect, useState } from "react";
import { useFacturation } from "@/hooks/useFacturation";
import { fetchChargesFixes, upsertChargeFixe } from "@/lib/gerant/finance";
import { formatEuro } from "@/utils/formatEuro";

const CATEGORIES = ["Assurance", "Publicité", "Administratif"];

function moisISO(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
}
function anneeDebut(d = new Date()) {
  return `${d.getFullYear()}-01-01`;
}
function anneeFin(d = new Date()) {
  return `${d.getFullYear() + 1}-01-01`;
}

export default function GerantFinance() {
  const [mois, setMois] = useState(moisISO());
  const [charges, setCharges] = useState([]);
  const [loadingAux, setLoadingAux] = useState(true);

  const { totals: totalsAnnee } = useFacturation(anneeDebut(), anneeFin(), undefined, true);
  const moisFin = new Date(mois);
  const moisFinISO = `${moisFin.getFullYear()}-${String(moisFin.getMonth() + 2).padStart(2, "0")}-01`;
  const { totals: totalsMois } = useFacturation(mois, moisFinISO, undefined, true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoadingAux(true);
      const c = await fetchChargesFixes(mois);
      if (cancelled) return;
      setCharges(CATEGORIES.map((cat) => c.find((x) => x.categorie === cat) ?? { categorie: cat, budget: 0, reel: 0 }));
      setLoadingAux(false);
    })();
    return () => { cancelled = true; };
  }, [mois]);

  const chargesFixesReelles = charges.reduce((s, c) => s + (Number(c.reel) || 0), 0);
  const chargesFixesBudget = charges.reduce((s, c) => s + (Number(c.budget) || 0), 0);

  const saveCharge = async (idx, field, value) => {
    const updated = [...charges];
    updated[idx] = { ...updated[idx], [field]: value };
    setCharges(updated);
  };
  const commitCharge = async (idx) => {
    const c = charges[idx];
    await upsertChargeFixe({ mois, categorie: c.categorie, budget: Number(c.budget) || 0, reel: Number(c.reel) || 0 });
  };

  return (
    <div className="glass-page glass-page-inner space-y-4">
      <h1 className="glass-heading">Suivi financier</h1>

      <div className="glass-card p-4 space-y-3">
        <h2 className="font-semibold text-lg text-slate-800">Commissions versées aux commerciaux</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="glass-kpi items-start text-left">
            <div className="text-xs glass-muted">Ce mois (brut)</div>
            <div className="text-xl font-semibold text-slate-800">{formatEuro(totalsMois.totalCommissionCommercialeHt)}</div>
          </div>
          <div className="glass-kpi items-start text-left">
            <div className="text-xs glass-muted">Cumul année (brut)</div>
            <div className="text-xl font-semibold text-slate-800">{formatEuro(totalsAnnee.totalCommissionCommercialeHt)}</div>
          </div>
          <div className="glass-kpi items-start text-left">
            <div className="text-xs glass-muted">CA HT — cumul année</div>
            <div className="text-xl font-semibold text-slate-800">{formatEuro(totalsAnnee.totalCaHt)}</div>
          </div>
        </div>
      </div>

      <div className="glass-card p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold text-lg text-slate-800">Charges fixes — {new Date(mois).toLocaleDateString("fr-FR", { month: "long", year: "numeric" })}</h2>
          <input type="month" value={mois.slice(0, 7)} onChange={(e) => setMois(`${e.target.value}-01`)} className="glass-input w-auto" />
        </div>
        <table className="glass-table glass-card overflow-hidden">
          <thead><tr><th>Catégorie</th><th>Budget (€)</th><th>Réel (€)</th></tr></thead>
          <tbody>
            {charges.map((c, idx) => (
              <tr key={c.categorie} className="glass-table-row">
                <td>{c.categorie}</td>
                <td>
                  <input
                    type="number"
                    className="glass-input w-28"
                    value={c.budget}
                    onChange={(e) => saveCharge(idx, "budget", e.target.value)}
                    onBlur={() => commitCharge(idx)}
                  />
                </td>
                <td>
                  <input
                    type="number"
                    className="glass-input w-28"
                    value={c.reel}
                    onChange={(e) => saveCharge(idx, "reel", e.target.value)}
                    onBlur={() => commitCharge(idx)}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="text-sm glass-muted">
          Total budget {formatEuro(chargesFixesBudget)} · Total réel {formatEuro(chargesFixesReelles)}
        </p>
      </div>

      {loadingAux && <p className="text-sm glass-muted">Chargement…</p>}
    </div>
  );
}
