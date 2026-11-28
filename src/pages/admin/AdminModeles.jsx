import { useEffect, useState } from "react";
import { supabase } from "@/supabaseClient";

const OBLIGATIONS = [
  ["À l'embauche", ["DPAE auprès de l'URSSAF : au plus tôt 8 jours avant l'embauche et avant la prise de poste", "Contrat de travail signé", "Inscription au registre unique du personnel", "Mutuelle : affiliation ou dispense écrite", "Prévoyance et retraite : notice d'information remise", "Visite d'information et de prévention (médecine du travail)", "Titre de séjour avec autorisation de travail pour un salarié non européen"]],
  ["Pendant le contrat", ["Bulletin de paie remis chaque mois", "Frais professionnels et IK remboursés sur justificatifs", "Entretien professionnel tous les 2 ans, bilan tous les 6 ans", "Suivi des échéances : visite médicale, permis, assurance, titre de séjour"]],
  ["Au départ", ["Solde de tout compte, certificat de travail, attestation France Travail", "Restitution du matériel et fermeture des accès", "Sortie du registre unique du personnel"]],
  ["Durées de conservation (repères CNIL)", ["Bulletins de paie : 5 ans minimum côté employeur (CNIL : 6 ans glissants en base active, disponibilité 50 ans pour les versions électroniques)", "Registre unique du personnel : 5 ans après le départ", "Candidatures non retenues : 5 ans après que le poste est pourvu (CVthèque : 2 ans max)", "Autres pièces : durée non fixée par la CNIL, à valider avec l'expert-comptable"]],
];

export default function AdminModeles() {
  const [modeles, setModeles] = useState([]);
  useEffect(() => { supabase.from("rh_modeles").select("*").order("ordre").then(({ data }) => setModeles(data ?? [])); }, []);
  return (
    <div className="glass-page glass-page-inner space-y-5">
      <div>
        <h1 className="glass-heading">Modèles et obligations</h1>
        <p className="text-sm glass-muted">Les modèles sont des Google Docs du Drive CarActif (dossier 05 - Modèles / Modèles RH). "Créer ma copie" ouvre une copie à remplir et enregistrer dans le dossier du salarié. Modèles à faire valider par l'expert-comptable ou un juriste.</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {modeles.map((m) => (
          <div key={m.id} className="glass-card p-4 space-y-2">
            <p className="text-xs uppercase tracking-wide glass-muted">{m.categorie}</p>
            <p className="font-semibold text-slate-800">{m.titre}</p>
            <p className="text-sm glass-muted">{m.description}</p>
            <a href={m.google_doc_url} target="_blank" rel="noopener noreferrer" className="glass-btn-secondary text-xs px-3 py-1.5 inline-flex">
              {m.google_doc_url?.endsWith("/copy") ? "Créer ma copie" : "Ouvrir"}
            </a>
          </div>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {OBLIGATIONS.map(([titre, items]) => (
          <div key={titre} className="glass-card p-4 space-y-2">
            <h2 className="font-semibold text-slate-800">{titre}</h2>
            <ul className="list-disc pl-5 text-sm space-y-1">{items.map((i) => <li key={i}>{i}</li>)}</ul>
          </div>
        ))}
      </div>
    </div>
  );
}
