import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/supabaseClient";
import { ROLES_LABEL, TYPES_DOCUMENT, alertesAgent, documentsManquants } from "@/lib/rh";

export default function AdminDossiers() {
  const [agents, setAgents] = useState([]);
  const [dossiers, setDossiers] = useState({});
  const [docs, setDocs] = useState({});
  const [recherche, setRecherche] = useState("");
  const [actifs, setActifs] = useState(true);

  useEffect(() => {
    (async () => {
      const [a, d, dc] = await Promise.all([
        supabase.from("agents").select("id, prenom, nom, role, actif, simulation, email").order("nom"),
        supabase.from("rh_dossiers").select("*"),
        supabase.from("rh_documents").select("agent_id, type, date_expiration"),
      ]);
      setAgents((a.data ?? []).filter((x) => !x.simulation));
      setDossiers(Object.fromEntries((d.data ?? []).map((x) => [x.agent_id, x])));
      const g = {}; (dc.data ?? []).forEach((x) => { (g[x.agent_id] ||= []).push(x); }); setDocs(g);
    })();
  }, []);

  const liste = useMemo(() => {
    const q = recherche.trim().toLowerCase();
    return agents.filter((a) => (!actifs || a.actif !== false) && (!q || `${a.prenom} ${a.nom} ${a.email ?? ""}`.toLowerCase().includes(q)));
  }, [agents, recherche, actifs]);

  const totalRequis = TYPES_DOCUMENT.filter((t) => t.requis).length;

  return (
    <div className="glass-page glass-page-inner space-y-4">
      <h1 className="glass-heading">Dossiers salariés</h1>
      <p className="text-sm glass-muted">Un dossier par personne (commerciaux, chefs de secteur, équipe RH, gérant). Clique sur un nom pour ouvrir le dossier.</p>
      <div className="flex flex-col sm:flex-row gap-3 sm:items-center">
        <input className="glass-input sm:w-72" placeholder="Rechercher" value={recherche} onChange={(e) => setRecherche(e.target.value)} />
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={actifs} onChange={(e) => setActifs(e.target.checked)} /> Actifs uniquement</label>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {liste.map((a) => {
          const dossier = dossiers[a.id]; const dd = docs[a.id] ?? [];
          const manquants = documentsManquants(dossier, dd).length;
          const alertes = alertesAgent(dossier ?? {}, dd);
          const pct = Math.round(((totalRequis - Math.min(manquants, totalRequis)) / totalRequis) * 100);
          return (
            <Link key={a.id} to={`/admin/dossiers/${a.id}`} className="glass-card p-4 block space-y-2 hover:ring-1 hover:ring-slate-300">
              <div className="flex items-center justify-between gap-2">
                <p className="font-semibold text-slate-800">{a.prenom} {a.nom}</p>
                <span className="text-xs glass-muted">{ROLES_LABEL[a.role] ?? a.role}</span>
              </div>
              <div className="h-2 rounded-full bg-slate-200 overflow-hidden"><div className="h-full bg-slate-700" style={{ width: `${pct}%` }} /></div>
              <p className="text-xs glass-muted">{dossier ? `Dossier complété à ${pct}%` : "Dossier non créé"}{manquants ? ` - ${manquants} document(s) manquant(s)` : ""}</p>
              {alertes.length > 0 && <p className="text-xs rounded-full bg-amber-100 text-amber-800 px-2 py-0.5 inline-block">{alertes.length} alerte{alertes.length > 1 ? "s" : ""}</p>}
            </Link>
          );
        })}
        {liste.length === 0 && <p className="glass-muted">Aucun résultat.</p>}
      </div>
    </div>
  );
}
