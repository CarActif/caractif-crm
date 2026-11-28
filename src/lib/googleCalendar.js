import { supabase } from "@/supabaseClient";

async function appeler(body) {
  const { data: sess } = await supabase.auth.getSession();
  if (!sess?.session) throw new Error("Tu n'es pas connecté au CRM : va sur la page de connexion, entre ton email et ton mot de passe, puis reviens dans Agenda");
  const { data, error } = await supabase.functions.invoke("google-calendar", { body });
  if (error) {
    let detail = error.message;
    try { const b = await error.context.json(); if (b?.error) detail = b.error; } catch { /* ignore */ }
    throw new Error(detail);
  }
  return data;
}

export async function statutLiaison() {
  const { data } = await supabase.from("v_google_liaison").select("google_email").maybeSingle();
  return data ?? null;
}
export async function lienConnexion() { return (await appeler({ action: "auth_url", origin: window.location.origin })).url; }
export async function deconnecter() { return appeler({ action: "deconnecter" }); }
export async function evenementsGoogle(from, to) {
  const r = await appeler({ action: "list_events", from: from.toISOString(), to: to.toISOString() });
  return r.events ?? [];
}
/** Meilleur effort : ne bloque jamais l'enregistrement du RDV. */
export async function synchroniserRdv(rdvId) {
  try { return await appeler({ action: "create_event", rdv_id: rdvId }); } catch { return null; }
}

export async function changerStatutRdv(rdvId, statut, compteRendu) {
  return appeler({ action: "set_status", rdv_id: rdvId, statut, compte_rendu: compteRendu });
}
export async function enregistrerRetour(rdvId, compteRendu) {
  return appeler({ action: "save_report", rdv_id: rdvId, compte_rendu: compteRendu });
}

/** Agenda Google d'un autre agent (gérant : tous ; chef : son équipe). */
export async function agendaGoogleAgent(from, to, agentId) {
  const r = await appeler({ action: "list_events", from: from.toISOString(), to: to.toISOString(), agent_id: agentId });
  return { events: r.events ?? [], connecte: r.connecte !== false, google_email: r.google_email ?? null };
}
