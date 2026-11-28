import { CATEGORIES_REMISE, TYPES_ABSENCE, TYPES_ENTRETIEN, fmtDate, joursOuvres, ajouterAnnees } from "@/lib/rh";

const aujourdhui = () => new Date().toISOString().slice(0, 10);
const L = (arr) => arr.map((x) => ({ value: x, label: x }));

const lab = (liste, v) => liste.find((x) => x.value === v)?.label ?? v;

export const URGENCES = {
  table: "rh_urgences", titre: "Personnes à prévenir en cas d'urgence", ordre: "ordre",
  champs: [
    { key: "nom", label: "Nom et prénom", requis: true }, { key: "lien", label: "Lien", type: "select", options: L(["Conjoint(e) ou partenaire", "Père ou mère", "Enfant", "Frère ou sœur", "Ami(e)", "Autre"]) },
    { key: "telephone", label: "Téléphone", requis: true }, { key: "ordre", label: "Ordre d'appel", type: "number", defaut: 1 },
  ],
  colonnes: [{ key: "ordre", label: "Ordre" }, { key: "nom", label: "Nom" }, { key: "lien", label: "Lien" }, { key: "telephone", label: "Téléphone" }],
};
export const REMISES = {
  table: "rh_remises", titre: "Clés, matériel et véhicule remis", ordre: "date_remise",
  champs: [
    { key: "categorie", label: "Catégorie", type: "select", options: CATEGORIES_REMISE, requis: true },
    { key: "designation", label: "Désignation", requis: true, suggestions: ["Clés du local", "Badge d'accès", "Téléphone professionnel", "Ordinateur portable", "Tablette", "Véhicule de service", "Carte carburant", "Cartes de visite", "Kit mandat (documents commerciaux)"] }, { key: "reference", label: "Référence / n° de série" },
    { key: "quantite", label: "Quantité", type: "number", defaut: 1 }, { key: "date_remise", label: "Date de remise", type: "date", requis: true, defaut: aujourdhui() },
    { key: "etat_remise", label: "État à la remise", type: "select", options: L(["Neuf", "Bon état", "Usé", "Endommagé"]), defaut: "Bon état" }, { key: "notes", label: "Notes", type: "textarea" },
  ],
  colonnes: [
    { key: "categorie", label: "Catégorie", rendu: (l) => lab(CATEGORIES_REMISE, l.categorie) }, { key: "designation", label: "Désignation" },
    { key: "reference", label: "Référence" }, { key: "quantite", label: "Qté" }, { key: "date_remise", label: "Remis le", rendu: (l) => fmtDate(l.date_remise) },
    { key: "statut", label: "Statut", rendu: (l, maj) => ({ remis: "Remis", restitue: "Restitué", perdu: "Perdu" }[l.statut]) },
  ],
};
export const ABSENCES = {
  table: "rh_absences", titre: "Congés et absences", ordre: "date_debut",
  champs: [
    { key: "type", label: "Type", type: "select", options: TYPES_ABSENCE, requis: true },
    { key: "date_debut", label: "Du", type: "date", requis: true }, { key: "date_fin", label: "Au", type: "date", requis: true },
    { key: "nb_jours", label: "Jours ouvrés (lun-ven, hors jours fériés)", type: "number", auto: (f) => joursOuvres(f.date_debut, f.date_fin) }, { key: "notes", label: "Notes", type: "textarea" },
  ],
  colonnes: [
    { key: "type", label: "Type", rendu: (l) => lab(TYPES_ABSENCE, l.type) }, { key: "date_debut", label: "Du", rendu: (l) => fmtDate(l.date_debut) },
    { key: "date_fin", label: "Au", rendu: (l) => fmtDate(l.date_fin) }, { key: "nb_jours", label: "Jours" },
    { key: "statut", label: "Statut", rendu: (l) => ({ demande: "En attente", accepte: "Accordé", refuse: "Refusé" }[l.statut]) },
  ],
};
export const ENTRETIENS = {
  table: "rh_entretiens", titre: "Entretiens", ordre: "date_entretien",
  champs: [
    { key: "type", label: "Type", type: "select", options: TYPES_ENTRETIEN, requis: true }, { key: "date_entretien", label: "Date", type: "date", requis: true, defaut: aujourdhui() },
    { key: "resume", label: "Résumé", type: "textarea" }, { key: "objectifs", label: "Objectifs fixés", type: "textarea" },
    { key: "prochaine_date", label: "Prochain entretien", type: "date", auto: (f) => (f.type === "annuel" ? ajouterAnnees(f.date_entretien, 1) : f.type === "professionnel" ? ajouterAnnees(f.date_entretien, 2) : "") }, { key: "partage", label: "Visible par le salarié", type: "checkbox" },
  ],
  colonnes: [
    { key: "type", label: "Type", rendu: (l) => lab(TYPES_ENTRETIEN, l.type) }, { key: "date_entretien", label: "Date", rendu: (l) => fmtDate(l.date_entretien) },
    { key: "resume", label: "Résumé" }, { key: "objectifs", label: "Objectifs" }, { key: "prochaine_date", label: "Prochain", rendu: (l) => fmtDate(l.prochaine_date) },
  ],
};
export const FORMATIONS = {
  table: "rh_formations", titre: "Formations", ordre: "date_debut",
  champs: [
    { key: "intitule", label: "Intitulé", requis: true }, { key: "organisme", label: "Organisme" },
    { key: "date_debut", label: "Date", type: "date" }, { key: "duree_heures", label: "Durée (heures)", type: "number" },
    { key: "statut", label: "Statut", type: "select", options: [{ value: "prevue", label: "Prévue" }, { value: "realisee", label: "Réalisée" }, { value: "annulee", label: "Annulée" }], defaut: "prevue" },
  ],
  colonnes: [
    { key: "intitule", label: "Intitulé" }, { key: "organisme", label: "Organisme" }, { key: "date_debut", label: "Date", rendu: (l) => fmtDate(l.date_debut) },
    { key: "duree_heures", label: "Heures" }, { key: "statut", label: "Statut", rendu: (l) => ({ prevue: "Prévue", realisee: "Réalisée", annulee: "Annulée" }[l.statut]) },
  ],
};
