/** Types de documents rangés dans l'archive privée du CRM. */
export const TYPES_DOCUMENTS: Record<string, string> = {
  carte_grise: "Carte grise",
  controle_technique: "Contrôle technique",
  assurance: "Attestation d'assurance",
  facture: "Facture ou carnet d'entretien",
  identite_vendeur: "Pièce d'identité du vendeur",
  identite_acheteur: "Pièce d'identité de l'acheteur",
  permis: "Permis de l'acheteur",
  mandat: "Mandat",
  non_gage: "Certificat de situation administrative",
  historique: "Rapport HistoVec",
  compteur: "Photo du compteur",
  defauts: "Déclaration des défauts",
  photo: "Photos",
  annonce: "Copie de l'annonce",
  accord_remise: "Accord écrit de remise",
  sequestre: "Preuve du séquestre",
  contrat_vente: "Contrat de vente",
  cession: "Certificat de cession",
  accuse_cession: "Accusé d'enregistrement de cession",
  garantie: "Garantie",
  livraison: "Procès-verbal de remise",
  facture_caractif: "Facture CarActif",
  reclamation: "Réclamation et réponse",
  identite: "Pièce d'identité",
  autre: "Autre",
};

export type Reponse = { r?: "oui" | "non" | "so"; note?: string };
export type Point = { code: string; ordre: number; section: string; libelle: string; article: string | null; types: string[]; so_possible: boolean };
export type Doc = { id: string; type: string; nom: string; path: string };

/** Points où un document n'est attendu que s'il y a eu une remise ou une réclamation. */
const PREUVE_FACULTATIVE = ["remise", "reclamation"];

/** Avancement d'une fiche : compte les réponses et les points « oui » sans aucun document. */
export function bilanFiche(points: Point[], reponses: Record<string, Reponse> = {}, typesPresents: string[] = []) {
  const n = { oui: 0, non: 0, so: 0, reste: 0, sansPreuve: 0, total: points.length };
  points.forEach((p) => {
    const r = reponses[p.code]?.r;
    if (!r) { n.reste += 1; return; }
    n[r] += 1;
    if (r === "oui" && !PREUVE_FACULTATIVE.includes(p.code) && p.types.length > 0 && !p.types.some((t) => typesPresents.includes(t))) n.sansPreuve += 1;
  });
  return { ...n, complet: n.total > 0 && n.reste === 0, conforme: n.total > 0 && n.reste === 0 && n.non === 0 };
}

export function parSection(points: Point[]) {
  const out: { titre: string; points: Point[] }[] = [];
  points.forEach((p) => {
    const s = out.find((x) => x.titre === p.section);
    if (s) s.points.push(p); else out.push({ titre: p.section, points: [p] });
  });
  return out;
}

export type EtatVente = "conforme" | "non_conforme" | "en_cours" | "a_faire";
export function etatFiche(f?: { statut?: string } | null): EtatVente {
  if (!f) return "a_faire";
  return f.statut === "conforme" || f.statut === "non_conforme" ? f.statut : "en_cours";
}

/** Totaux d'un ensemble de ventes. Le taux ne porte que sur les fiches validées. */
export function synthese(etats: EtatVente[]) {
  const c = { conforme: 0, non_conforme: 0, en_cours: 0, a_faire: 0 };
  etats.forEach((e) => { c[e] += 1; });
  const validees = c.conforme + c.non_conforme;
  return { ...c, total: etats.length, validees, taux: validees ? Math.round((c.conforme / validees) * 100) : null };
}
