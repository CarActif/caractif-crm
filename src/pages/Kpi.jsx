import { useEffect, useState } from "react";
import { supabase } from "@/supabaseClient";
import { useCurrentAgent } from "@/context/CurrentAgentContext";
import { formatEuro } from "@/utils/formatEuro";

function moisCourant() { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`; }
const pct = (v) => (v == null ? "—" : `${v} %`);

/** KPI du mois : le périmètre (soi / équipe / tous) est appliqué par la base (RLS). */
export default function Kpi() {
  const { isGerant, isChef } = useCurrentAgent();
  const [mois, setMois] = useState(moisCourant());
  const [rows, setRows] = useState([]);
  const [rappels, setRappels] = useState([]);
  const [dormants, setDormants] = useState([]);

  useEffect(() => {
    (async () => {
      const [k, r, d] = await Promise.all([
        supabase.from("v_kpi_agent_mois").select("*").eq("mois", mois).order("ventes", { ascending: false }),
        supabase.from("v_alertes_rappels").select("*"),
        supabase.from("v_mandats_dormants").select("*"),
      ]);
      setRows(k.data ?? []); setRappels(r.data ?? []); setDormants(d.data ?? []);
    })();
  }, [mois]);

  const somme = (k) => rows.reduce((s, r) => s + (Number(r[k]) || 0), 0);
  const titre = isGerant ? "KPI — vue gérant" : isChef ? "KPI — mon équipe" : "Mes KPI";

  return (
    <div className="glass-page glass-page-inner space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="glass-heading">{titre}</h1>
        <input type="month" className="glass-input w-auto" value={mois.slice(0, 7)} onChange={(e) => e.target.value && setMois(e.target.value + "-01")} />
      </div>
      <div className="glass-card p-4 overflow-x-auto">
        <table className="glass-table glass-card overflow-hidden">
          <thead><tr><th>Agent</th><th>Appels</th><th>Joignabilité</th><th>RDV pris</th><th>% RDV</th><th>Mandats signés</th><th>Publiés</th><th>Ventes</th><th>Commissions TTC (clients)</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.agent_id} className="glass-table-row">
                <td>{r.prenom} {r.nom}</td><td>{r.appels}</td><td>{pct(r.taux_joignabilite_pct)}</td>
                <td>{r.rdv_pris}</td><td>{pct(r.taux_rdv_pct)}</td><td>{r.mandats_signes}</td>
                <td>{r.publies}</td><td>{r.ventes}</td><td>{formatEuro(r.commission_ttc)}</td>
              </tr>
            ))}
            {rows.length > 1 && (
              <tr className="font-semibold"><td>Total</td><td>{somme("appels")}</td><td /><td>{somme("rdv_pris")}</td><td /><td>{somme("mandats_signes")}</td><td>{somme("publies")}</td><td>{somme("ventes")}</td><td>{formatEuro(somme("commission_ttc"))}</td></tr>
            )}
            {rows.length === 0 && <tr><td colSpan={9} className="text-center glass-muted py-4">Aucune activité ce mois-ci.</td></tr>}
          </tbody>
        </table>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="glass-card p-4">
          <h2 className="font-semibold text-slate-800 mb-2">Rappels en retard ({rappels.length})</h2>
          {rappels.map((c) => <p key={c.contact_id} className="text-sm">{c.nom_complet} — {c.telephone ?? "sans n°"} — {new Date(c.date_rappel).toLocaleDateString("fr-FR")}</p>)}
          {rappels.length === 0 && <p className="text-sm glass-muted">Aucun.</p>}
        </div>
        <div className="glass-card p-4">
          <h2 className="font-semibold text-slate-800 mb-2">Mandats sans mouvement &gt; 14 jours ({dormants.length})</h2>
          {dormants.map((m) => <p key={m.mandat_id} className="text-sm">{m.marque} {m.modele} — {m.statut}</p>)}
          {dormants.length === 0 && <p className="text-sm glass-muted">Aucun.</p>}
        </div>
      </div>
    </div>
  );
}
