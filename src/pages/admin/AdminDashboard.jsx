import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/supabaseClient";
import { useCurrentAgent } from "@/context/CurrentAgentContext";
import { alertesAgent } from "@/lib/rh";

const STATUTS_CONTRAT = [
  { key: "VDI", label: "VDI" },
  { key: "CDI_essai", label: "CDI période d'essai" },
  { key: "CDI_confirme", label: "CDI confirmé" },
];

function formatDate(iso) {
  return new Date(iso).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" });
}

function Tuile({ to, valeur, label, accent }) {
  return (
    <Link to={to} className={`glass-card p-4 block transition hover:ring-1 hover:ring-slate-300 ${accent ? "ring-1 ring-amber-400" : ""}`}>
      <p className="text-3xl font-semibold text-slate-800">{valeur}</p>
      <p className="text-sm glass-muted mt-1">{label}</p>
    </Link>
  );
}

export default function AdminDashboard() {
  const { agent } = useCurrentAgent();
  const [data, setData] = useState(null);

  useEffect(() => {
    (async () => {
      const [cand, postes, agents, dossiers, docsExp, ik, absences] = await Promise.all([
        supabase.from("candidatures").select("id, nom, statut, created_at, postes:poste_id ( titre )").order("created_at", { ascending: false }),
        supabase.from("postes").select("id, statut"),
        supabase.from("agents").select("id, prenom, nom, role, statut_contrat, actif, simulation"),
        supabase.from("rh_dossiers").select("*"),
        supabase.from("rh_documents").select("agent_id, type, date_expiration").not("date_expiration", "is", null),
        supabase.from("rh_ik").select("id").eq("statut", "soumis"),
        supabase.from("rh_absences").select("id").eq("statut", "demande"),
      ]);
      const ags = (agents.data ?? []).filter((a) => !a.simulation && a.actif !== false);
      const alertes = ags.flatMap((a) => alertesAgent(dossiers.data?.find((d) => d.agent_id === a.id) ?? { agent_id: a.id }, (docsExp.data ?? []).filter((d) => d.agent_id === a.id)).map((x) => ({ ...x, agent: a })));
      setData({
        candidatures: cand.data ?? [],
        postes: postes.data ?? [],
        agents: (agents.data ?? []).filter((a) => !a.simulation),
        alertes, ikASoumettre: ik.data?.length ?? 0, absencesEnAttente: absences.data?.length ?? 0,
      });
    })();
  }, []);

  if (!data) return <div className="glass-page glass-page-inner"><p className="glass-muted">Chargement…</p></div>;

  const nouvelles = data.candidatures.filter((c) => c.statut === "nouveau");
  const entretiens = data.candidatures.filter((c) => c.statut === "entretien");
  const postesOuverts = data.postes.filter((p) => p.statut === "ouvert").length;
  const actifs = data.agents.filter((a) => a.actif !== false && ["commercial", "chef_secteur"].includes(a.role));

  return (
    <div className="glass-page glass-page-inner space-y-5">
      <div>
        <h1 className="glass-heading">Administratif et RH</h1>
        <p className="text-sm glass-muted">Bonjour {agent?.prenom}, voici l'état du recrutement et de l'équipe.</p>
      </div>

      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        <Tuile to="/admin/candidatures" valeur={nouvelles.length} label="Nouvelles candidatures à traiter" accent={nouvelles.length > 0} />
        <Tuile to="/admin/candidatures" valeur={entretiens.length} label="Candidats en entretien" />
        <Tuile to="/admin/postes" valeur={postesOuverts} label="Postes ouverts sur le site" />
        <Tuile to="/admin/equipe" valeur={actifs.length} label="Commerciaux et chefs de secteur actifs" />
      </div>

      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        <Tuile to="/admin/ik" valeur={data.ikASoumettre} label="Notes de frais km à valider" accent={data.ikASoumettre > 0} />
        <Tuile to="/admin/absences" valeur={data.absencesEnAttente} label="Demandes de congés en attente" accent={data.absencesEnAttente > 0} />
        <Tuile to="/admin/dossiers" valeur={data.alertes.length} label="Alertes sur les dossiers" accent={data.alertes.length > 0} />
        <Tuile to="/admin/modeles" valeur={8} label="Modèles de documents (Google Docs)" />
      </div>

      {data.alertes.length > 0 && (
        <div className="glass-card p-4 space-y-1">
          <h2 className="font-semibold text-slate-800">À traiter sur les dossiers</h2>
          {data.alertes.slice(0, 12).map((a, i) => (
            <Link key={i} to={`/admin/dossiers/${a.agent.id}`} className={`block text-sm hover:underline ${a.niveau === "rouge" ? "text-red-600" : "text-amber-800"}`}>
              {a.agent.prenom} {a.agent.nom} : {a.texte}
            </Link>
          ))}
          {data.alertes.length > 12 && <p className="text-xs glass-muted">et {data.alertes.length - 12} autres, voir les dossiers.</p>}
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="glass-card p-4 space-y-2">
          <h2 className="font-semibold text-slate-800">Dernières candidatures</h2>
          {data.candidatures.slice(0, 6).map((c) => (
            <Link key={c.id} to="/admin/candidatures" className="flex items-center justify-between gap-3 text-sm hover:bg-slate-50 rounded px-1 py-1">
              <span className="min-w-0">
                <span className="font-medium text-slate-800">{c.nom}</span>
                <span className="glass-muted"> · {c.postes?.titre || "Candidature spontanée"}</span>
              </span>
              <span className="text-xs glass-muted whitespace-nowrap">{formatDate(c.created_at)}</span>
            </Link>
          ))}
          {data.candidatures.length === 0 && <p className="text-sm glass-muted">Aucune candidature pour le moment.</p>}
        </div>

        <div className="glass-card p-4 space-y-2">
          <h2 className="font-semibold text-slate-800">Équipe par type de contrat</h2>
          {STATUTS_CONTRAT.map((s) => (
            <div key={s.key} className="flex items-center justify-between text-sm">
              <span>{s.label}</span>
              <span className="font-semibold text-slate-800">{actifs.filter((a) => a.statut_contrat === s.key).length}</span>
            </div>
          ))}
          <div className="flex items-center justify-between text-sm">
            <span>Contrat non renseigné</span>
            <span className="font-semibold text-slate-800">{actifs.filter((a) => !a.statut_contrat).length}</span>
          </div>
          <Link to="/admin/equipe" className="inline-block text-sm text-blue-600 hover:underline pt-1">Voir l'annuaire de l'équipe</Link>
        </div>
      </div>
    </div>
  );
}
