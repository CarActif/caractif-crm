// Validation et aides de saisie communes à la création et à la modification d'un mandat.
export const ANNEE_MIN = 1950;
export const anneeMax = () => new Date().getFullYear() + 1;

/** AB123CD ou ab-123-cd devient AB-123-CD (format SIV). Sinon, majuscules sans espaces superflus. */
export function normaliserPlaque(v) {
  const brut = String(v ?? "").toUpperCase().trim();
  const s = brut.replace(/[^A-Z0-9]/g, "");
  if (/^[A-Z]{2}\d{3}[A-Z]{2}$/.test(s)) return `${s.slice(0, 2)}-${s.slice(2, 5)}-${s.slice(5)}`;
  return brut;
}

/** VIN : majuscules, sans I, O, Q ni caractères spéciaux, 17 signes maximum. */
export const normaliserVin = (v) => String(v ?? "").toUpperCase().replace(/[^A-HJ-NPR-Z0-9]/g, "").slice(0, 17);

export const chiffres = (v) => String(v ?? "").replace(/\D/g, "");
export const milliers = (v) => (v === "" || v == null ? "" : Number(chiffres(v)).toLocaleString("fr-FR"));

/** Champs qui empêchent l'enregistrement. */
export function champsBloquants(form, { contactRequis }) {
  const manque = {};
  if (contactRequis && !form.contact_id) manque.contact_id = "Contact";
  if (!form.marque) manque.marque = "Marque";
  if (!String(form.modele ?? "").trim()) manque.modele = "Modèle";
  const an = Number(form.annee);
  if (!form.annee || an < ANNEE_MIN || an > anneeMax()) manque.annee = `Année (entre ${ANNEE_MIN} et ${anneeMax()})`;
  if (form.kilometrage === "" || form.kilometrage == null || Number(form.kilometrage) < 0) manque.kilometrage = "Kilométrage";
  if (!form.prix_net_vendeur || Number(form.prix_net_vendeur) <= 0) manque.prix_net_vendeur = "Prix net vendeur";
  return manque;
}

/** Champs recommandés : un avertissement, jamais un blocage. */
export function champsRecommandes(form, nbPhotos = 0) {
  const r = [];
  if (!form.immatriculation) r.push("Immatriculation");
  if (!form.version) r.push("Version");
  if (!form.finition) r.push("Finition");
  if (!form.boite_vitesse) r.push("Boîte de vitesse");
  if (!form.energie) r.push("Carburant");
  if (!form.departement) r.push("Département");
  if (nbPhotos < 5) r.push(nbPhotos === 0 ? "Photos" : `Photos (${nbPhotos} sur 5 conseillées)`);
  return r;
}

/** Pourcentage de complétude de la fiche. */
export function completude(form, nbPhotos = 0) {
  const cles = ["immatriculation", "marque", "modele", "version", "finition", "annee", "kilometrage", "boite_vitesse", "energie", "motorisation",
    "puissance_fiscale", "couleur", "critair", "departement", "prix_net_vendeur", "commission_ttc", "garantie", "carrosserie", "interieur"];
  const remplis = cles.filter((k) => form[k] !== "" && form[k] != null).length;
  const bonus = (nbPhotos >= 5 ? 2 : nbPhotos > 0 ? 1 : 0) + ((form.equipements?.length ?? 0) > 0 ? 1 : 0) + ((form.entretien?.length ?? 0) > 0 ? 1 : 0);
  return Math.min(100, Math.round(((remplis + bonus) / (cles.length + 4)) * 100));
}
