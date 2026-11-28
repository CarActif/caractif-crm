import { supabase } from "@/supabaseClient";
import { synchroniserRdv } from "@/lib/googleCalendar";

export const PROSPECT_STATUTS = [
  { value: "a_contacter", label: "À contacter" },
  { value: "contacte_a_rappeler", label: "Contacté – à rappeler" },
  { value: "injoignable", label: "Injoignable" },
  { value: "rdv_pris", label: "RDV pris" },
  { value: "rdv_realise", label: "RDV réalisé" },
  { value: "perdu", label: "Perdu" },
];

export const RESULTATS_APPEL = [
  { value: "joint_a_rappeler", label: "Joint – à rappeler", rappel: true },
  { value: "injoignable", label: "Injoignable", rappel: true },
  { value: "rdv_pris", label: "RDV pris" },
  { value: "refus", label: "Refus" },
  { value: "faux_numero", label: "Faux numéro" },
];

/** Enregistre un appel : le trigger base met à jour le statut du contact. */
export async function enregistrerAppel(contactId, resultat, { note, dateRappel } = {}) {
  const { error } = await supabase.from("journal_appels").insert({
    contact_id: contactId,
    resultat,
    note: note || null,
    date_rappel: dateRappel ? new Date(dateRappel).toISOString() : null,
  });
  if (error) throw error;
}

export async function marquerRdvRealise(contactId) {
  const { error } = await supabase.from("contacts").update({ prospect_statut: "rdv_realise" }).eq("id", contactId);
  if (error) throw error;
}

const fmtG = (d) => new Date(d).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

/** Lien « Ajouter à Google Agenda » (aucune clé API requise). */
export function lienGoogleAgenda({ titre, debut, fin, lieu, notes }) {
  const p = new URLSearchParams({ action: "TEMPLATE", text: titre, dates: `${fmtG(debut)}/${fmtG(fin)}`, details: notes || "", location: lieu || "" });
  return `https://calendar.google.com/calendar/render?${p.toString()}`;
}

export async function creerRdv(contact, debutLocal, lieu) {
  const debut = new Date(debutLocal);
  const fin = new Date(debut.getTime() + 60 * 60 * 1000);
  const { data: rdv, error } = await supabase.from("rdv").insert({ contact_id: contact.id, debut: debut.toISOString(), fin: fin.toISOString(), lieu: lieu || null }).select("id").single();
  if (error) throw error;
  await synchroniserRdv(rdv.id);
  return lienGoogleAgenda({ titre: `RDV CarActif – ${contact.nom_complet}`, debut, fin, lieu, notes: contact.telephone ? `Tél : ${contact.telephone}` : "" });
}
