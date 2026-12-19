import { supabase } from "@/supabaseClient";

export const PRIORITES = {
  1: { label: "Rappel promis dépassé", classe: "bg-rose-100 text-rose-800" },
  2: { label: "RDV pris, sans suite", classe: "bg-orange-100 text-orange-800" },
  3: { label: "Intéressé, sans nouvelle", classe: "bg-amber-100 text-amber-800" },
  4: { label: "À rappeler", classe: "bg-sky-100 text-sky-800" },
  5: { label: "Injoignable", classe: "bg-slate-200 text-slate-700" },
  6: { label: "Jamais appelé", classe: "bg-slate-100 text-slate-600" },
};

export const ACTIONS = {
  appeler: "Appeler",
  sms: "Envoyer un SMS",
  ecarter: "Écarter",
};

const SELECT_RESULTATS =
  "id, run_id, contact_id, priorite, raison, action, doute, statut, brouillon_sms, brouillon_trame, created_at, contact:contact_id (id, nom_complet, telephone, prospect_statut, date_rappel, nb_appels, dernier_contact_le, agent_id)";

/** Propositions « nouveau » visibles par l'utilisateur (le périmètre est appliqué par la base). */
export async function fetchPriorites() {
  const { data, error } = await supabase
    .from("assistant_resultats")
    .select(SELECT_RESULTATS)
    .eq("assistant_slug", "relances")
    .eq("statut", "nouveau")
    .order("priorite", { ascending: true })
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).filter((r) => r.contact);
}

/** Lance le classement (appel à la fonction Edge, côté serveur). */
export async function lancerClassement() {
  const { data, error } = await supabase.functions.invoke("assistant-relances", { body: { action: "classer" } });
  if (error) throw new Error(await messageErreur(error));
  if (data?.error) throw new Error(data.error);
  return data;
}

/** Génère (ou régénère) le SMS ou la trame d'appel d'une proposition. */
export async function genererBrouillon(resultatId, type) {
  const { data, error } = await supabase.functions.invoke("assistant-relances", {
    body: { action: "brouillon", resultat_id: resultatId, type },
  });
  if (error) throw new Error(await messageErreur(error));
  if (data?.error) throw new Error(data.error);
  return data.texte;
}

async function messageErreur(error) {
  try {
    const corps = await error.context?.json?.();
    if (corps?.error) return corps.error;
  } catch { /* ignore */ }
  return error.message || "Erreur inconnue";
}

export async function changerStatutResultat(id, statut) {
  const { error } = await supabase.from("assistant_resultats").update({ statut }).eq("id", id);
  if (error) throw error;
}

/** Marque « fait » les propositions encore ouvertes d'un contact (après un appel enregistré). */
export async function cloreResultatsContact(contactId) {
  await supabase.from("assistant_resultats").update({ statut: "fait" }).eq("contact_id", contactId).eq("statut", "nouveau");
}

/** Résumé pour les tableaux de bord. */
export async function fetchResumeRelances() {
  const rows = await fetchPriorites();
  return {
    total: rows.length,
    urgentes: rows.filter((r) => r.priorite <= 3).length,
    doutes: rows.filter((r) => r.doute).length,
    rows,
  };
}
