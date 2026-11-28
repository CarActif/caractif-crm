import { supabase } from "@/supabaseClient";

export const BUCKET = "rh-documents";

/** Types de documents du dossier salarié. requis = nécessaire pour que le dossier soit complet. */
export const TYPES_DOCUMENT = [
  { value: "contrat", label: "Contrat de travail signé", requis: true, partage: true },
  { value: "avenant", label: "Avenant", partage: true },
  { value: "piece_identite", label: "Pièce d'identité", requis: true, expire: true },
  { value: "titre_sejour", label: "Titre de séjour / autorisation de travail", expire: true, requisHorsUE: true },
  { value: "justificatif_domicile", label: "Justificatif de domicile", requis: true },
  { value: "rib", label: "RIB", requis: true },
  { value: "carte_vitale", label: "Carte vitale / attestation", requis: true },
  { value: "dpae", label: "Accusé de réception DPAE", requis: true, partage: true, salarieSeulement: true },
  { value: "mutuelle", label: "Mutuelle (adhésion ou dispense)", requis: true, partage: true, salarieSeulement: true },
  { value: "charte_confidentialite", label: "Charte de confidentialité signée", requis: true, partage: true },
  { value: "visite_medicale", label: "Avis de visite médicale (aptitude)", expire: true },
  { value: "permis_conduire", label: "Permis de conduire", expire: true, requisVehicule: true },
  { value: "carte_grise", label: "Carte grise", requisVehicule: true },
  { value: "assurance_vehicule", label: "Assurance véhicule (usage professionnel)", expire: true, requisVehicule: true },
  { value: "diplome", label: "Diplôme" },
  { value: "cv", label: "CV" },
  { value: "formation", label: "Attestation de formation", partage: true },
  { value: "decharge", label: "Décharge de remise signée", partage: true },
  { value: "attestation", label: "Attestation / courrier", partage: true },
  { value: "autre", label: "Autre" },
];
export const labelType = (v) => TYPES_DOCUMENT.find((t) => t.value === v)?.label ?? v;

export const CATEGORIES_REMISE = [
  { value: "cles", label: "Clés" },
  { value: "badge", label: "Badge / accès" },
  { value: "vehicule", label: "Véhicule" },
  { value: "telephone", label: "Téléphone" },
  { value: "informatique", label: "Ordinateur / tablette" },
  { value: "documents", label: "Documents commerciaux" },
  { value: "autre", label: "Autre" },
];
export const TYPES_ABSENCE = [
  { value: "conges_payes", label: "Congés payés" },
  { value: "maladie", label: "Arrêt maladie" },
  { value: "sans_solde", label: "Congé sans solde" },
  { value: "evenement_familial", label: "Événement familial" },
  { value: "formation", label: "Formation" },
  { value: "autre", label: "Autre" },
];
export const TYPES_ENTRETIEN = [
  { value: "periode_essai", label: "Fin de période d'essai" },
  { value: "annuel", label: "Entretien annuel" },
  { value: "professionnel", label: "Entretien professionnel (2 ans)" },
  { value: "bilan_6_ans", label: "Bilan à 6 ans" },
  { value: "autre", label: "Autre" },
];
export const NATIONALITES = ["Française", "Union européenne, EEE ou Suisse", "Hors Union européenne"];
export const TYPES_CONTRAT = ["CDI", "CDD", "VDI", "Apprentissage ou alternance", "Stage"];
export const TEMPS_TRAVAIL = ["Temps plein", "Temps partiel"];
export const SITUATIONS = ["Célibataire", "En couple (concubinage ou PACS)", "Marié(e)", "Divorcé(e) ou séparé(e)", "Veuf(ve)", "Non communiqué"];
export const MOTIFS_SORTIE = ["Démission", "Rupture conventionnelle", "Fin de période d'essai (à l'initiative de l'employeur)", "Fin de période d'essai (à l'initiative du salarié)", "Fin de CDD", "Licenciement", "Fin de contrat VDI", "Retraite", "Autre"];
export const MOTIFS_DISPENSE = ["Couvert par la mutuelle obligatoire du conjoint", "CDD ou contrat de moins de 12 mois", "Temps partiel de très courte durée", "Bénéficiaire de la complémentaire santé solidaire", "Autre (préciser dans les notes)"];
export const POSTES_PAR_ROLE = { commercial: "Commercial(e) itinérant(e)", chef_secteur: "Chef(fe) de secteur", gerant: "Gérant(e)", admin_rh: "Responsable administratif(ve) et RH" };
export const INTITULES = Object.values(POSTES_PAR_ROLE);
/** Statut du CRM (agents.statut_contrat) vers type de contrat du dossier. */
export const contratDepuisStatut = (st) => (st === "VDI" ? "VDI" : st === "CDI_essai" || st === "CDI_confirme" ? "CDI" : "");
export const ajouterAnnees = (d, n) => { if (!d) return ""; const x = new Date(d); x.setFullYear(x.getFullYear() + n); return x.toISOString().slice(0, 10); };
export function joursOuvres(debut, fin) {
  if (!debut || !fin) return "";
  let n = 0; const d = new Date(debut); const f = new Date(fin);
  if (f < d) return "";
  for (; d <= f; d.setDate(d.getDate() + 1)) { const j = d.getDay(); if (j !== 0 && j !== 6) n++; }
  return n;
}

export const STATUTS_IK = { brouillon: "Brouillon", soumis: "Soumis", valide: "Validé", paye: "Payé", refuse: "Refusé" };
export const ROLES_LABEL = { commercial: "Commercial", chef_secteur: "Chef de secteur", gerant: "Gérant", admin_rh: "Admin et RH" };

export const CHECKLISTS = {
  arrivee: [
    ["pieces", "Pièces du dossier reçues"],
    ["contrat", "Contrat de travail signé"],
    ["dpae", "DPAE effectuée avant la prise de poste"],
    ["registre", "Inscription au registre unique du personnel"],
    ["mutuelle", "Mutuelle : adhésion ou dispense écrite"],
    ["prevoyance", "Prévoyance et retraite : notice remise"],
    ["vip", "Visite d'information et de prévention demandée"],
    ["cles", "Clés, badge et matériel remis (décharge signée)"],
    ["acces", "Accès CRM, Google et messagerie créés"],
    ["urgence", "Contacts d'urgence recueillis"],
    ["vehicule", "Véhicule perso : carte grise, assurance usage pro, permis"],
    ["charte", "Charte de confidentialité signée"],
    ["formation", "Formation initiale planifiée"],
  ],
  depart: [
    ["rupture", "Courrier ou accord de rupture conservé"],
    ["solde", "Dernier bulletin et solde de tout compte"],
    ["certificat", "Certificat de travail remis"],
    ["francetravail", "Attestation France Travail remise"],
    ["regularisation", "Congés et frais (IK) régularisés"],
    ["restitution", "Clés, badge, véhicule et matériel restitués"],
    ["reaffectation", "Mandats et contacts réaffectés"],
    ["desactivation", "Accès CRM, Google et messagerie désactivés"],
    ["registre_sortie", "Sortie du registre unique du personnel"],
    ["archivage", "Dossier archivé avec durée de conservation"],
  ],
};

export const fmtDate = (d) => (d ? new Date(d).toLocaleDateString("fr-FR") : "");
export const fmtMois = (d) => (d ? new Date(d).toLocaleDateString("fr-FR", { month: "long", year: "numeric" }) : "");
export const euro = (n) => (n == null || n === "" ? "" : Number(n).toLocaleString("fr-FR", { style: "currency", currency: "EUR" }).replace(/[  ]/g, " "));
const aujourdhui = () => new Date().toISOString().slice(0, 10);
export const joursAvant = (d) => (d ? Math.ceil((new Date(d) - new Date(aujourdhui())) / 86400000) : null);

// --- Stockage prive ---------------------------------------------------------
const nettoyer = (nom) => nom.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-zA-Z0-9._-]+/g, "_");

export async function uploadRh(agentId, dossier, file) {
  const path = `${agentId}/${dossier}/${Date.now()}-${nettoyer(file.name)}`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, file, { upsert: false });
  if (error) throw error;
  return path;
}
export async function ouvrirRh(path) {
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, 300);
  if (error) throw error;
  window.open(data.signedUrl, "_blank", "noopener,noreferrer");
}

// --- Indemnites kilometriques ----------------------------------------------
const cvBareme = (cv) => (!cv || cv <= 3 ? 3 : cv >= 7 ? 7 : cv);
function annuel(km, b, electrique) {
  if (!b || km <= 0) return 0;
  const v = km <= 5000 ? km * b.t1 : km <= 20000 ? km * b.t2_taux + b.t2_fixe : km * b.t3;
  return electrique ? v * 1.2 : v;
}
/** Le barème dépend du total annuel : l'indemnité du mois = barème(cumul avec le mois) - barème(cumul avant). */
export function calculerIk({ baremes, annee, cv, electrique, kmAvant, kmMois }) {
  const b = baremes.find((x) => x.annee === annee && x.cv === cvBareme(cv));
  if (!b) return null;
  const v = annuel(kmAvant + kmMois, b, electrique) - annuel(kmAvant, b, electrique);
  return Math.round(v * 100) / 100;
}
export async function fetchBaremes() {
  const { data } = await supabase.from("rh_ik_bareme").select("*");
  return (data ?? []).map((b) => ({ ...b, t1: +b.t1, t2_taux: +b.t2_taux, t2_fixe: +b.t2_fixe, t3: +b.t3 }));
}

// --- Completude et alertes --------------------------------------------------
export const estVDI = (dossier) => dossier?.type_contrat === "VDI";
export function documentsManquants(dossier, documents) {
  const aVehicule = !!dossier?.vehicule_immatriculation;
  const horsUE = dossier?.nationalite === NATIONALITES[2];
  const presents = new Set(documents.map((d) => d.type));
  return TYPES_DOCUMENT.filter((t) => {
    if (estVDI(dossier) && t.salarieSeulement) return false;
    return (t.requis || (t.requisVehicule && aVehicule) || (t.requisHorsUE && horsUE)) && !presents.has(t.value);
  });
}
export function alertesAgent(dossier, documents) {
  const liste = [];
  documents.forEach((d) => {
    const j = joursAvant(d.date_expiration);
    if (j != null && j <= 60) liste.push({ niveau: j < 0 ? "rouge" : "ambre", texte: `${labelType(d.type)} ${j < 0 ? "expiré" : "expire"} le ${fmtDate(d.date_expiration)}` });
  });
  const essai = joursAvant(dossier?.date_fin_periode_essai);
  if (essai != null && essai >= 0 && essai <= 30) liste.push({ niveau: "ambre", texte: `Fin de période d'essai le ${fmtDate(dossier.date_fin_periode_essai)}` });
  const vip = joursAvant(dossier?.vip_prochaine);
  if (vip != null && vip <= 60) liste.push({ niveau: vip < 0 ? "rouge" : "ambre", texte: `Visite médicale à planifier (${fmtDate(dossier.vip_prochaine)})` });
  if (estVDI(dossier)) return liste;
  if (dossier && !dossier.dpae_date) liste.push({ niveau: "ambre", texte: "DPAE non renseignée" });
  if (dossier && !dossier.registre_inscrit) liste.push({ niveau: "ambre", texte: "Pas inscrit au registre du personnel" });
  if (dossier && !dossier.mutuelle_statut) liste.push({ niveau: "ambre", texte: "Mutuelle : affiliation ou dispense à renseigner" });
  return liste;
}
