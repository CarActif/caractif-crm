import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { supabase } from "@/supabaseClient";
import { fetchAllMandats, updateMandatDates, validateMandat } from "@/lib/gerant/mandats";
import { toDateInputValue } from "@/lib/mandatDates";
import { formatEuro } from "@/utils/formatEuro";

export default function GerantMandats() {
  const [searchParams, setSearchParams] = useSearchParams();
  const agentFilter = searchParams.get("agent") ?? "";

  const [mandats, setMandats] = useState([]);
  const [agents, setAgents] = useState([]);
  const [statutFilter, setStatutFilter] = useState("");
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    const [m, agentsRes] = await Promise.all([
      fetchAllMandats(),
      supabase.from("agents").select("id, prenom, nom"),
    ]);
    setMandats(m);
    setAgents(agentsRes.data ?? []);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const agentsById = useMemo(() => {
    const map = {};
    agents.forEach((a) => { map[a.id] = a; });
    return map;
  }, [agents]);

  const filtered = mandats.filter((m) => {
    if (agentFilter && m.agent_id !== agentFilter) return false;
    if (statutFilter && m.statut !== statutFilter) return false;
    return true;
  });

  const setAgentFilter = (id) => {
    if (id) setSearchParams({ agent: id }); else setSearchParams({});
  };

  const editDate = async (mandatId, field, value) => {
    setMandats((prev) => prev.map((m) => (m.id === mandatId ? { ...m, [field]: value || null } : m)));
    try {
      await updateMandatDates(mandatId, { [field]: value || null });
    } catch (e) {
      alert("Échec de l'enregistrement de la date : " + e.message);
    }
  };

  const handleValider = async (mandatId) => {
    const { data: { session } } = await supabase.auth.getSession();
    const { data: agent } = await supabase.from("agents").select("id").eq("user_id", session?.user?.id).maybeSingle();
    await validateMandat(mandatId, agent?.id ?? null);
    setMandats((prev) => prev.map((m) => (m.id === mandatId ? { ...m, validated_at: new Date().toISOString(), validated_by: agent?.id ?? null } : m)));
  };

  const statuts = [...new Set(mandats.map((m) => m.statut).filter(Boolean))];

  return (
    <div className="glass-page glass-page-inner space-y-4">
      <h1 className="glass-heading">Tous les mandats</h1>

      <div className="flex flex-wrap gap-3">
        <select className="glass-input w-auto" value={agentFilter} onChange={(e) => setAgentFilter(e.target.value)}>
          <option value="">Tous les commerciaux</option>
          {agents.map((a) => (
            <option key={a.id} value={a.id}>{a.prenom} {a.nom}</option>
          ))}
        </select>
        <select className="glass-input w-auto" value={statutFilter} onChange={(e) => setStatutFilter(e.target.value)}>
          <option value="">Tous statuts</option>
          {statuts.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        {agentFilter && (
          <button className="glass-btn-secondary text-sm px-3" onClick={() => setAgentFilter("")}>
            Réinitialiser le filtre commercial
          </button>
        )}
      </div>

      <div className="glass-card p-4 space-y-3 overflow-x-auto">
        <table className="glass-table glass-card overflow-hidden">
          <thead>
            <tr>
              <th>Véhicule</th>
              <th>Commercial</th>
              <th>Statut</th>
              <th>Prix net</th>
              <th>Commission</th>
              <th>Validation</th>
              <th>Signature</th>
              <th>Publication</th>
              <th>Vente</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((m) => {
              const agent = agentsById[m.agent_id];
              const pending = m.validation_requise && !m.validated_at;
              return (
                <tr key={m.id} className="glass-table-row">
                  <td>
                    <Link to={`/detail/${m.id}`} className="font-medium text-slate-800 hover:underline">
                      {m.marque} {m.modele}
                    </Link>
                  </td>
                  <td>
                    {agent ? (
                      <button className="text-blue-600 hover:underline text-sm" onClick={() => setAgentFilter(m.agent_id)}>
                        {agent.prenom} {agent.nom}
                      </button>
                    ) : "—"}
                  </td>
                  <td>{m.statut ?? "—"}</td>
                  <td>{formatEuro(m.prix_net_vendeur)}</td>
                  <td>{formatEuro(m.commission_ttc)}</td>
                  <td>
                    {!m.validation_requise ? (
                      <span className="text-xs glass-muted">—</span>
                    ) : pending ? (
                      <button className="glass-btn-secondary text-xs px-2 py-1" onClick={() => handleValider(m.id)}>
                        Valider
                      </button>
                    ) : (
                      <span className="text-xs text-emerald-600">Validé</span>
                    )}
                  </td>
                  <td>
                    <input type="date" className="glass-input py-1 text-sm w-36"
                      value={toDateInputValue(m.date_signature)}
                      onChange={(e) => editDate(m.id, "date_signature", e.target.value)} />
                  </td>
                  <td>
                    <input type="date" className="glass-input py-1 text-sm w-36"
                      value={toDateInputValue(m.date_publication)}
                      onChange={(e) => editDate(m.id, "date_publication", e.target.value)} />
                  </td>
                  <td>
                    <input type="date" className="glass-input py-1 text-sm w-36"
                      value={toDateInputValue(m.date_vente)}
                      onChange={(e) => editDate(m.id, "date_vente", e.target.value)} />
                  </td>
                </tr>
              );
            })}
            {!loading && filtered.length === 0 && (
              <tr><td colSpan={9} className="text-center glass-muted py-4">Aucun mandat pour ce filtre.</td></tr>
            )}
          </tbody>
        </table>
        <p className="text-xs glass-muted">
          Les dates ci-dessus pilotent directement les périodes affichées dans Vue d'ensemble, Suivi
          financier et Commerciaux (ventes = date de vente dans la période sélectionnée).
        </p>
      </div>

      {loading && <p className="text-sm glass-muted">Chargement…</p>}
    </div>
  );
}
