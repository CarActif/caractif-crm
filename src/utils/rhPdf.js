import pdfMake from "pdfmake/build/pdfmake";
import vfsFonts from "pdfmake/build/vfs_fonts";

if (pdfMake) pdfMake.vfs = vfsFonts.vfs;

const NAVY = "#0B2545";
const MUTED = "#64748B";
const LINE = "#CBD5E1";
const fd = (d) => (d ? new Date(d).toLocaleDateString("fr-FR") : "");
const nom = (a) => `${a?.prenom ?? ""} ${a?.nom ?? ""}`.trim();
const nombre = (n) => Number(n ?? 0).toLocaleString("fr-FR").replace(/[  ]/g, " ");
const euro = (n) => Number(n ?? 0).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).replace(/[  ]/g, " ") + " EUR";

const base = (titre, contenu) => ({
  pageSize: "A4",
  pageMargins: [46, 50, 46, 54],
  defaultStyle: { font: "Roboto", fontSize: 10, color: "#1E293B", lineHeight: 1.2 },
  footer: (p, n) => ({ columns: [{ text: "CarActif SARL - Dunkerque", color: MUTED, fontSize: 8 }, { text: `Page ${p} / ${n}`, alignment: "right", color: MUTED, fontSize: 8 }], margin: [46, 14, 46, 0] }),
  content: [
    { text: "CarActif", fontSize: 11, bold: true, color: NAVY },
    { text: titre, fontSize: 18, bold: true, color: NAVY, margin: [0, 4, 0, 14] },
    ...contenu,
  ],
});
const lay = { hLineColor: () => LINE, vLineColor: () => LINE, paddingTop: () => 6, paddingBottom: () => 6 };

/** Décharge de remise de clés et de matériel (remises en cours du salarié). */
export function genererDecharge({ agent, dossier, remises }) {
  const lignes = remises.map((r) => [r.designation, r.reference ?? "", String(r.quantite ?? 1), r.etat_remise ?? "", fd(r.date_remise)]);
  const doc = base("Décharge de remise de clés et de matériel", [
    { text: [`Je soussigné(e) `, { text: nom(agent), bold: true }, `${dossier?.intitule_poste ? `, ${dossier.intitule_poste},` : ","} reconnais avoir reçu de CarActif les éléments suivants :`], margin: [0, 0, 0, 10] },
    { table: { headerRows: 1, widths: ["*", 90, 40, 90, 60], body: [
      [{ text: "Désignation", bold: true }, { text: "Référence", bold: true }, { text: "Qté", bold: true }, { text: "État à la remise", bold: true }, { text: "Date", bold: true }],
      ...(lignes.length ? lignes : [["", "", "", "", ""]]),
    ] }, layout: lay },
    { text: "Je m'engage à utiliser ce matériel uniquement dans le cadre de mon activité professionnelle, à en prendre soin, à signaler immédiatement toute perte, vol ou dégradation, et à le restituer à la fin de mon contrat ou sur demande de l'entreprise.", margin: [0, 14, 0, 14] },
    { text: "Restitution", bold: true, color: NAVY, margin: [0, 0, 0, 4] },
    { text: "Date : ______________    État : ______________    Éléments manquants ou dégradés : ______________" },
    { text: `Fait à ______________, le ${fd(new Date())}, en deux exemplaires.`, margin: [0, 18, 0, 22] },
    { columns: [{ text: "Le salarié (« lu et approuvé »)\n\n\n" }, { text: "Pour CarActif\n\n\n" }] },
  ]);
  pdfMake.createPdf(doc).download(`Decharge - ${nom(agent)} - ${fd(new Date()).replace(/\//g, "-")}.pdf`);
}

/** Note de frais mensuelle d'indemnités kilométriques. */
export function genererNoteIK({ agent, dossier, ik }) {
  const mois = new Date(ik.mois).toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
  const doc = base(`Note de frais - Indemnités kilométriques (${mois})`, [
    { table: { widths: [120, "*"], body: [
      [{ text: "Salarié", color: MUTED }, nom(agent)],
      [{ text: "Véhicule", color: MUTED }, `${dossier?.vehicule_immatriculation ?? "non renseigné"} - ${dossier?.vehicule_cv_fiscaux ?? "?"} CV${dossier?.vehicule_electrique ? " - électrique" : ""}`],
      [{ text: "Kilomètres du mois", color: MUTED }, `${nombre(ik.km)} km`],
      [{ text: "Indemnité calculée", color: MUTED }, { text: euro(ik.montant), bold: true }],
      [{ text: "Statut", color: MUTED }, ik.statut],
    ] }, layout: lay },
    { text: "Détail des trajets", bold: true, color: NAVY, margin: [0, 16, 0, 4] },
    { text: ik.detail || "Non détaillé.", margin: [0, 0, 0, 12] },
    { text: "Le montant est calculé avec le barème kilométrique de l'année : le barème dépend du total annuel de kilomètres professionnels et de la puissance fiscale.", color: MUTED, fontSize: 9, margin: [0, 0, 0, 20] },
    { text: "Je certifie sur l'honneur l'exactitude de ces informations. Date et signature :" },
  ]);
  pdfMake.createPdf(doc).download(`IK - ${nom(agent)} - ${mois}.pdf`);
}
