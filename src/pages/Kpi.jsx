import { useEffect, useState } from "react";
import { supabase } from "@/supabaseClient";
import { useCurrentAgent } from "@/context/CurrentAgentContext";
import { formatEuro } from "@/utils/formatEuro";
import CountUp from "@/components/ui/CountUp";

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

  const tuiles = [
    { l: "Appels", v: somme("appels"), f: (n) => Math.round(n).toLocaleString("fr-FR") },
    { l: "Mandats signés", v: somme("mandats_signes"), f: (n) => Math.round(n).toLocaleString("fr-FR") },
    { l: "Ventes", v: somme("ventes"), f: (n) => Math.round(n).toLocaleString("fr-FR") },
    { l: "Commissions TTC", v: somme("commission_ttc"), f: (n) => formatEuro(n) },
  ];

  return (
    <div className="glass-page glass-page-inner space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="glass-heading">{titre}</h1>
          <p className="text-sm glass-muted">Activité du mois, calculée en direct.</p>
        </div>
        <input type="month" className="glass-input w-auto" value={mois.slice(0, 7)} onChange={(e) => e.target.value && setMois(e.target.value + "-01")} />
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {tuiles.map((t) => (
          <div key={t.l} className="glass-card p-4">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-400">{t.l}</p>
            <p className="mt-1 text-2xl md:text-3xl font-bold text-slate-900"><CountUp value={t.v} format={t.f} /></p>
          </div>
        ))}
      </div>

      <div className="glass-card p-2 md:p-4 overflow-x-auto">
        <table className="w-full text-sm min-w-[720px]">
          <thead>
            <tr className="text-left text-xs uppercase tracking-wide text-slate-400">
              {["Agent", "Appels", "Joignabilité", "RDV pris", "% RDV", "Signés", "Publiés", "Ventes", "Commissions TTC"].map((h) => <th key={h} className="px-3 py-2 font-medium">{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.agent_id} className="border-t border-slate-100 hover:bg-slate-50/70 transition-colors">
                <td className="px-3 py-3 font-medium text-slate-900">{r.prenom} {r.nom}</td><td className="px-3">{r.appels}</td><td className="px-3">{pct(r.taux_joignabilite_pct)}</td>
                <td className="px-3">{r.rdv_pris}</td><td className="px-3">{pct(r.taux_rdv_pct)}</td><td className="px-3">{r.mandats_signes}</td>
                <td className="px-3">{r.publies}</td><td className="px-3 font-semibold">{r.ventes}</td><td className="px-3">{formatEuro(r.commission_ttc)}</td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={9} className="text-center glass-muted py-8">Aucune activité ce mois-ci.</td></tr>}
          </tbody>
        </table>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="glass-card p-4">
          <div className="flex items-center justify-between mb-3">
            <h2>Rappels en retard</h2>
            <span className="glass-badge">{rappels.length}</span>
          </div>
          <ul className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
            {rappels.map((c) => (
              <li key={c.contact_id} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                <span className="font-medium text-slate-800 truncate">{c.nom_complet}</span>
                <span className="text-slate-500 shrink-0">{c.telephone ?? "sans n°"} · {new Date(c.date_rappel).toLocaleDateString("fr-FR")}</span>
              </li>
            ))}
          </ul>
          {rappels.length === 0 && <p className="text-sm glass-muted">Aucun rappel en retard.</p>}
        </div>
        <div className="glass-card p-4">
          <div className="flex items-center justify-between mb-3">
            <h2>Sans mouvement depuis plus de 14 jours</h2>
            <span className="glass-badge">{dormants.length}</span>
          </div>
          <ul className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
            {dormants.map((m) => (
              <li key={m.mandat_id} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                <span className="font-medium text-slate-800 truncate">{m.marque} {m.modele}</span>
                <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs text-slate-600">{m.statut}</span>
              </li>
            ))}
          </ul>
          {dormants.length === 0 && <p className="text-sm glass-muted">Aucun mandat dormant.</p>}
        </div>
      </div>
    </div>
  );
}
