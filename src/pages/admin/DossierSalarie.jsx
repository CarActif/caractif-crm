import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { supabase } from "@/supabaseClient";
import { ROLES_LABEL, alertesAgent } from "@/lib/rh";
import { genererDecharge } from "@/utils/rhPdf";
import DossierIdentite from "@/components/rh/DossierIdentite";
import DocumentsRh from "@/components/rh/DocumentsRh";
import PaiesRh from "@/components/rh/PaiesRh";
import IkRh from "@/components/rh/IkRh";
import ChecklistRh from "@/components/rh/ChecklistRh";
import RhListe from "@/components/rh/RhListe";
import { URGENCES, REMISES, ABSENCES, ENTRETIENS, FORMATIONS } from "@/components/rh/sections";

const ONGLETS = [
  ["dossier", "Dossier"], ["urgences", "Urgences"], ["documents", "Documents"], ["paies", "Fiches de paie"], ["remises", "Clés et matériel"],
  ["ik", "Indemnités km"], ["absences", "Congés et absences"], ["suivi", "Entretiens et formations"], ["checklists", "Arrivée et départ"],
];

export default function DossierSalarie() {
  const { id } = useParams();
  const [agent, setAgent] = useState(null);
  const [dossier, setDossier] = useState(null);
  const [docs, setDocs] = useState([]);
  const [onglet, setOnglet] = useState("dossier");

  const chargerDossier = async () => {
    const { data } = await supabase.from("rh_dossiers").select("*").eq("agent_id", id).maybeSingle();
    setDossier(data);
  };
  useEffect(() => {
    supabase.from("agents").select("id, prenom, nom, role, email, telephone").eq("id", id).maybeSingle().then(({ data }) => setAgent(data));
    chargerDossier();
  }, [id]); // eslint-disable-line

  if (!agent) return <div className="glass-page glass-page-inner"><p className="glass-muted">Chargement...</p></div>;
  const alertes = alertesAgent(dossier ?? {}, docs);

  return (
    <div className="glass-page glass-page-inner space-y-4">
      <div>
        <Link to="/admin/dossiers" className="text-sm text-blue-600 hover:underline">Retour aux dossiers</Link>
        <h1 className="glass-heading">{agent.prenom} {agent.nom}</h1>
        <p className="text-sm glass-muted">{ROLES_LABEL[agent.role]} - {agent.email}</p>
      </div>
      {alertes.length > 0 && (
        <div className="glass-card p-3 space-y-1">
          {alertes.map((a, i) => <p key={i} className={`text-sm ${a.niveau === "rouge" ? "text-red-600 font-medium" : "text-amber-800"}`}>{a.texte}</p>)}
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {ONGLETS.map(([k, l]) => (
          <button key={k} onClick={() => setOnglet(k)} className={`px-3 py-1.5 rounded-full text-sm ${onglet === k ? "glass-btn-primary" : "glass-btn-secondary"}`}>{l}</button>
        ))}
      </div>

      {onglet === "dossier" && <DossierIdentite agentId={id} onChange={setDossier} />}
      {onglet === "urgences" && <RhListe agentId={id} {...URGENCES} />}
      {onglet === "documents" && <DocumentsRh agentId={id} dossier={dossier} onLoaded={setDocs} />}
      {onglet === "paies" && <PaiesRh agentId={id} />}
      {onglet === "remises" && (
        <RhListe agentId={id} {...REMISES}
          aide="Génère la décharge à faire signer, puis ajoute-la dans l'onglet Documents (type : Décharge de remise signée)."
          extra={(lignes, maj) => (
            <button type="button" className="glass-btn-secondary text-xs px-3 py-1.5" onClick={() => genererDecharge({ agent, dossier, remises: lignes.filter((l) => l.statut === "remis") })}>PDF de la décharge</button>
          )}
          colonnes={[...REMISES.colonnes, { key: "actions", label: "Restitution", rendu: (l, maj) => l.statut === "remis"
            ? <span className="space-x-2 text-xs"><button className="text-slate-800 hover:underline" onClick={() => maj(l.id, { statut: "restitue", date_restitution: new Date().toISOString().slice(0, 10) })}>Restitué</button><button className="text-red-600 hover:underline" onClick={() => maj(l.id, { statut: "perdu" })}>Perdu</button></span> : l.date_restitution ? new Date(l.date_restitution).toLocaleDateString("fr-FR") : "" }]} />
      )}
      {onglet === "ik" && <IkRh agent={agent} dossier={dossier} mode="rh" />}
      {onglet === "absences" && (
        <RhListe agentId={id} {...ABSENCES}
          colonnes={[...ABSENCES.colonnes, { key: "decision", label: "Décision", rendu: (l, maj) => l.statut === "demande"
            ? <span className="space-x-2 text-xs"><button className="text-slate-800 hover:underline" onClick={() => maj(l.id, { statut: "accepte" })}>Accorder</button><button className="text-red-600 hover:underline" onClick={() => maj(l.id, { statut: "refuse" })}>Refuser</button></span> : "" }]} />
      )}
      {onglet === "suivi" && <div className="space-y-4"><RhListe agentId={id} {...ENTRETIENS} /><RhListe agentId={id} {...FORMATIONS} /></div>}
      {onglet === "checklists" && <ChecklistRh agentId={id} />}
    </div>
  );
}
