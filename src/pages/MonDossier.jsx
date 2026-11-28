import { useEffect, useState } from "react";
import { supabase } from "@/supabaseClient";
import { useCurrentAgent } from "@/context/CurrentAgentContext";
import DossierIdentite from "@/components/rh/DossierIdentite";
import DocumentsRh from "@/components/rh/DocumentsRh";
import PaiesRh from "@/components/rh/PaiesRh";
import IkRh from "@/components/rh/IkRh";
import RhListe from "@/components/rh/RhListe";
import { URGENCES, REMISES, ABSENCES, ENTRETIENS, FORMATIONS } from "@/components/rh/sections";

const ONGLETS = [["infos", "Mes informations"], ["urgences", "Contacts d'urgence"], ["paies", "Mes fiches de paie"], ["documents", "Mes documents"], ["materiel", "Mon matériel"], ["ik", "Mes frais km"], ["absences", "Mes congés"], ["suivi", "Entretiens et formations"]];

/** Espace personnel RH de chaque salarié (lecture de son dossier, frais km, demandes de congés). */
export default function MonDossier() {
  const { agent } = useCurrentAgent();
  const [dossier, setDossier] = useState(null);
  const [onglet, setOnglet] = useState("infos");

  useEffect(() => {
    if (!agent?.id) return;
    supabase.from("rh_dossiers").select("*").eq("agent_id", agent.id).maybeSingle().then(({ data }) => setDossier(data));
  }, [agent?.id]);

  if (!agent) return <div className="glass-page glass-page-inner"><p className="glass-muted">Chargement...</p></div>;
  const lectureSeule = { peutAjouter: false, peutSupprimer: false };

  return (
    <div className="glass-page glass-page-inner space-y-4">
      <div>
        <h1 className="glass-heading">Mon dossier RH</h1>
        <p className="text-sm glass-muted">Tes informations administratives, fiches de paie, frais kilométriques et demandes de congés. Pour corriger une information, contacte le service RH.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {ONGLETS.map(([k, l]) => <button key={k} onClick={() => setOnglet(k)} className={`px-3 py-1.5 rounded-full text-sm ${onglet === k ? "glass-btn-primary" : "glass-btn-secondary"}`}>{l}</button>)}
      </div>
      {onglet === "infos" && <DossierIdentite agentId={agent.id} lecture />}
      {onglet === "urgences" && <RhListe agentId={agent.id} {...URGENCES} aide="Ces personnes seront prévenues en cas d'accident ou d'urgence. Tu peux les modifier toi-même." />}
      {onglet === "paies" && <PaiesRh agentId={agent.id} lecture />}
      {onglet === "documents" && <DocumentsRh agentId={agent.id} dossier={dossier} lecture />}
      {onglet === "materiel" && <RhListe agentId={agent.id} {...REMISES} {...lectureSeule} />}
      {onglet === "ik" && <IkRh agent={agent} dossier={dossier} mode="self" />}
      {onglet === "absences" && <RhListe agentId={agent.id} {...ABSENCES} aide="Ta demande est envoyée au service RH, qui l'accorde ou la refuse." peutSupprimer={true} />}
      {onglet === "suivi" && <div className="space-y-4"><RhListe agentId={agent.id} {...ENTRETIENS} {...lectureSeule} /><RhListe agentId={agent.id} {...FORMATIONS} {...lectureSeule} /></div>}
    </div>
  );
}
