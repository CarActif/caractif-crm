import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/supabaseClient";
import PeriodSelector from "@/components/gerant/PeriodSelector";
import { fetchObjectifs, objectifActif } from "@/lib/gerant/objectifs";
import { updateStatutContrat } from "@/lib/gerant/agents";
import { enrichirMandatCommission, getCommissionCommercialeCumulee } from "@/lib/commission";
import { LABEL_COLONNE_COMMISSION_BRUT } from "@/lib/commissionLabels";
import { formatEuro } from "@/utils/formatEuro";
import MesCommerciaux from "@/pages/MesCommerciaux";
import AgentsSecteurs from "@/components/gerant/AgentsSecteurs";

const STATUTS_CONTRAT = [
  { value: "", label: "—" },
  { value: "VDI", label: "VDI" },
  { value: "CDI_essai", label: "CDI période d'essai" },
  { value: "CDI_confirme", label: "CDI confirmé" },
];

export default function GerantCommerciaux() {
  const [period, setPeriod] = useState(null);
  const [agents, setAgents] = useState([]);
  const [ventes, setVentes] = useState([]);
  const [objectifs, setObjectifs] = useState([]);
  const [chefs, setChefs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!period) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      const [agentsRes, ventesRes, objs] = await Promise.all([
        supabase.from("agents").select("id, prenom, nom, role, statut_contrat, actif").eq("role", "commercial"),
        supabase
          .from("mandats")
          .select("id, agent_id, prix_net_vendeur, prix_affiche, commission_ttc, validation_requise, date_vente")
          .not("date_vente", "is", null)
          .gte("date_vente", period.start)
          .lt("date_vente", period.end),
        fetchObjectifs(),
      ]);
      if (cancelled) return;
      setAgents(agentsRes.data ?? []);
      const { data: chefsData } = await supabase.from("agents").select("id, prenom, nom, secteur, departements").eq("role", "chef_secteur").order("prenom");
      setChefs(chefsData ?? []);
      setVentes((ventesRes.data ?? []).map(enrichirMandatCommission));
      setObjectifs(objs);
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [period]);

  const classement = agents
    .map((a) => {
      const ventesAgent = ventes.filter((v) => v.agent_id === a.id);
      return {
        ...a,
        nbVentes: ventesAgent.length,
        caHt: ventesAgent.reduce((s, v) => s + v.ca_ht, 0),
        commissionBrut: getCommissionCommercialeCumulee(ventesAgent.reduce((s, v) => s + v.ca_ht, 0)),
      };
    })
    .sort((a, b) => b.nbVentes - a.nbVentes || b.commissionBrut - a.commissionBrut);

  const vdi = agents.filter((a) => a.statut_contrat === "VDI" && a.actif);
  const objectifVdi = period ? objectifActif(objectifs, "VDI", new Date(period.start)) : null;

  const handleStatutChange = async (agentId, value) => {
    setAgents((prev) => prev.map((a) => (a.id === agentId ? { ...a, statut_contrat: value || null } : a)));
    try {
      await updateStatutContrat(agentId, value);
    } catch (e) {
      alert("Échec de la mise à jour du statut : " + e.message);
    }
  };

  return (
    <div className="glass-page glass-page-inner space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="glass-heading">Suivi commercial</h1>
        <PeriodSelector onChange={setPeriod} />
      </div>

      <div className="glass-card p-4 space-y-3">
        <h2 className="font-semibold text-lg text-slate-800">Classement — ventes de la période</h2>
        <table className="glass-table glass-card overflow-hidden">
          <thead><tr><th>Commercial</th><th>Statut</th><th>Ventes</th><th>CA HT</th><th>{LABEL_COLONNE_COMMISSION_BRUT}</th><th /></tr></thead>
          <tbody>
            {classement.map((a) => (
              <tr key={a.id} className="glass-table-row">
                <td><Link to={`/gerant/equipe/${a.id}`} className="text-blue-600 hover:underline font-medium">{a.prenom} {a.nom}</Link></td>
                <td>
                  <select
                    className="glass-input py-1 text-sm w-auto"
                    value={a.statut_contrat ?? ""}
                    onChange={(e) => handleStatutChange(a.id, e.target.value)}
                  >
                    {STATUTS_CONTRAT.map((s) => (
                      <option key={s.value} value={s.value}>{s.label}</option>
                    ))}
                  </select>
                </td>
                <td>{a.nbVentes}</td>
                <td>{formatEuro(a.caHt)}</td>
                <td className="font-semibold">{formatEuro(a.commissionBrut)}</td>
                <td>
                  <Link to={`/gerant/mandats?agent=${a.id}`} className="text-blue-600 hover:underline text-sm whitespace-nowrap">
                    Voir ses mandats
                  </Link>
                </td>
              </tr>
            ))}
            {classement.length === 0 && (
              <tr><td colSpan={6} className="text-center glass-muted py-4">Aucun commercial actif.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {chefs.length > 0 && (
        <div className="glass-card p-4 space-y-3">
          <h2 className="font-semibold text-lg text-slate-800">Chefs de secteur</h2>
          <div className="flex flex-wrap gap-3">
            {chefs.map((c) => (
              <Link key={c.id} to={`/gerant/equipe/${c.id}`} className="rounded-xl bg-white/60 px-4 py-3 hover:bg-white/90 transition">
                <div className="font-medium text-blue-700">{c.prenom} {c.nom}</div>
                <div className="text-xs text-slate-500">Voir la fiche et l'équipe →</div>
              </Link>
            ))}
          </div>
        </div>
      )}

      <div className="glass-card p-4 space-y-3">
        <h2 className="font-semibold text-lg text-slate-800">VDI — progression vers le passage en CDI</h2>
        {!objectifVdi ? (
          <p className="text-sm glass-muted">
            Aucun objectif VDI défini pour cette période — configure-le dans "Objectifs".
          </p>
        ) : (
          <ul className="space-y-2">
            {vdi.map((a) => {
              const nb = ventes.filter((v) => v.agent_id === a.id).length;
              const pct = objectifVdi.ventes_cible ? Math.min(100, (nb / objectifVdi.ventes_cible) * 100) : 0;
              return (
                <li key={a.id} className="space-y-1">
                  <div className="flex justify-between text-sm">
                    <span>{a.prenom} {a.nom}</span>
                    <span className="glass-muted">{nb} / {objectifVdi.ventes_cible ?? "—"}</span>
                  </div>
                  <div className="h-2 rounded-full bg-white/50 overflow-hidden">
                    <div className="h-full bg-blue-600" style={{ width: `${pct}%` }} />
                  </div>
                </li>
              );
            })}
            {vdi.length === 0 && <p className="text-sm glass-muted">Aucun VDI actif.</p>}
          </ul>
        )}
      </div>

      <MesCommerciaux />

      <AgentsSecteurs />

      {loading && <p className="text-sm glass-muted">Chargement…</p>}
    </div>
  );
}
