import { Link } from "react-router-dom";
import { useEffect, useState } from "react";
import { supabase } from "@/supabaseClient";
import { ROLES, parseDepartements, updateAgentProfil, fetchHistorique } from "@/lib/gerant/agents";

const STATUTS = [
  { value: "", label: "—" },
  { value: "VDI", label: "VDI" },
  { value: "CDI_essai", label: "CDI période d'essai" },
  { value: "CDI_confirme", label: "CDI confirmé" },
];

/** Équipe, rôles, départements et superviseurs — modifiable par le gérant. */
export default function AgentsSecteurs() {
  const [agents, setAgents] = useState([]);
  const [drafts, setDrafts] = useState({});
  const [msg, setMsg] = useState(null);
  const [histo, setHisto] = useState(null);
  const [liaisons, setLiaisons] = useState({});

  const load = async () => {
    const { data } = await supabase
      .from("agents")
      .select("id, prenom, nom, role, statut_contrat, actif, departements, superviseur_id")
      .order("nom");
    setAgents(data ?? []);
    setDrafts({});
    const { data: l } = await supabase.from("v_google_liaisons_equipe").select("agent_id, google_email");
    setLiaisons(Object.fromEntries((l ?? []).map((x) => [x.agent_id, x.google_email || "connecté"])));
  };
  useEffect(() => { load(); }, []);

  const chefs = agents.filter((a) => a.role === "chef_secteur" || a.role === "gerant");
  const val = (a, k) => (drafts[a.id]?.[k] !== undefined ? drafts[a.id][k] : k === "deptTxt" ? (a.departements ?? []).join(", ") : a[k] ?? "");
  const setD = (id, k, v) => setDrafts((d) => ({ ...d, [id]: { ...d[id], [k]: v } }));

  const save = async (a) => {
    const d = drafts[a.id];
    if (!d) return;
    const patch = {};
    if (d.role !== undefined) patch.role = d.role;
    if (d.statut_contrat !== undefined) patch.statut_contrat = d.statut_contrat || null;
    if (d.superviseur_id !== undefined) patch.superviseur_id = d.superviseur_id || null;
    if (d.actif !== undefined) patch.actif = d.actif;
    if (d.deptTxt !== undefined) {
      const { departements, invalides } = parseDepartements(d.deptTxt);
      if (invalides.length) { setMsg(`Départements invalides : ${invalides.join(", ")}`); return; }
      patch.departements = departements;
    }
    try {
      await updateAgentProfil(a.id, patch);
      setMsg(`${a.prenom} ${a.nom} : enregistré.`);
      load();
    } catch (e) { setMsg("Échec : " + e.message); }
  };

  const showHisto = async (a) => {
    try { setHisto({ agent: a, lignes: await fetchHistorique(a.id) }); } catch (e) { setMsg(e.message); }
  };

  return (
    <div className="glass-card p-4 space-y-3">
      <h2 className="font-semibold text-lg text-slate-800">Équipe, secteurs et supervision</h2>
      <p className="text-sm glass-muted">
        Départements (ex. 59, 62, 75), rôle et superviseur sont indépendants : le superviseur est choisi à la main.
      </p>
      {msg && <p className="text-sm text-blue-700">{msg}</p>}
      <div className="overflow-x-auto">
        <table className="glass-table glass-card overflow-hidden">
          <thead><tr><th>Agent</th><th>Rôle</th><th>Statut</th><th>Départements</th><th>Supervisé par</th><th>Compte Google lié</th><th>Actif</th><th /></tr></thead>
          <tbody>
            {agents.map((a) => (
              <tr key={a.id} className="glass-table-row">
                <td className="whitespace-nowrap"><Link to={`/gerant/equipe/${a.id}`} className="text-blue-600 hover:underline">{a.prenom} {a.nom}</Link></td>
                <td>
                  <select className="glass-input py-1 text-sm w-auto" value={val(a, "role")} onChange={(e) => setD(a.id, "role", e.target.value)}>
                    {ROLES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
                  </select>
                </td>
                <td>
                  <select className="glass-input py-1 text-sm w-auto" value={val(a, "statut_contrat")} onChange={(e) => setD(a.id, "statut_contrat", e.target.value)}>
                    {STATUTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                  </select>
                </td>
                <td><input className="glass-input py-1 text-sm w-40" value={val(a, "deptTxt")} onChange={(e) => setD(a.id, "deptTxt", e.target.value)} placeholder="59, 62" /></td>
                <td>
                  <select className="glass-input py-1 text-sm w-auto" value={val(a, "superviseur_id")} onChange={(e) => setD(a.id, "superviseur_id", e.target.value)}>
                    <option value="">—</option>
                    {chefs.filter((c) => c.id !== a.id).map((c) => <option key={c.id} value={c.id}>{c.prenom} {c.nom}</option>)}
                  </select>
                </td>
                <td className="text-sm">{liaisons[a.id] ?? <span className="glass-muted">non lié</span>}</td>
                <td><input type="checkbox" checked={drafts[a.id]?.actif ?? a.actif !== false} onChange={(e) => setD(a.id, "actif", e.target.checked)} /></td>
                <td className="whitespace-nowrap space-x-2">
                  <button className="text-blue-600 hover:underline text-sm disabled:opacity-40" disabled={!drafts[a.id]} onClick={() => save(a)}>Enregistrer</button>
                  <button className="text-slate-600 hover:underline text-sm" onClick={() => showHisto(a)}>Historique</button>
                </td>
              </tr>
            ))}
            {agents.length === 0 && <tr><td colSpan={8} className="text-center glass-muted py-4">Aucun agent.</td></tr>}
          </tbody>
        </table>
      </div>
      {histo && (
        <div className="text-sm space-y-1">
          <div className="flex justify-between"><strong>Historique — {histo.agent.prenom} {histo.agent.nom}</strong>
            <button className="text-blue-600" onClick={() => setHisto(null)}>Fermer</button></div>
          {histo.lignes.length === 0 && <p className="glass-muted">Aucun changement enregistré.</p>}
          {histo.lignes.map((l, i) => (
            <p key={i} className="glass-muted">{new Date(l.modifie_le).toLocaleString("fr-FR")} — {l.champ} : {l.ancienne_valeur || "∅"} → {l.nouvelle_valeur || "∅"}</p>
          ))}
        </div>
      )}
    </div>
  );
}
