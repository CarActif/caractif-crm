import { supabase } from "@/supabaseClient";

/** Réservé au gérant — protégé côté base par la policy agents_write_gerant. */
export async function updateStatutContrat(agentId, statutContrat) {
  const { error } = await supabase
    .from("agents")
    .update({ statut_contrat: statutContrat || null })
    .eq("id", agentId);
  if (error) throw error;
}

export const ROLES = [
  { value: "commercial", label: "Commercial" },
  { value: "chef_secteur", label: "Chef de secteur" },
  { value: "gerant", label: "Gérant" },
  { value: "admin_rh", label: "Admin et RH" },
];

/** Départements valides : 01–95 (sans 20), 2A, 2B, 971–976. */
export function parseDepartements(texte) {
  const liste = String(texte || "")
    .split(/[\s,;]+/)
    .map((d) => d.trim().toUpperCase())
    .filter(Boolean)
    .map((d) => (/^\d$/.test(d) ? "0" + d : d));
  const ok = /^(0[1-9]|[1-8][0-9]|9[0-5]|2A|2B|97[1-6])$/;
  const invalides = liste.filter((d) => !ok.test(d));
  return { departements: [...new Set(liste.filter((d) => ok.test(d)))], invalides };
}

/** Réservé au gérant (RLS + trigger côté base). */
export async function updateAgentProfil(agentId, patch) {
  const { error } = await supabase.from("agents").update(patch).eq("id", agentId);
  if (error) throw error;
}

export async function fetchHistorique(agentId) {
  const { data, error } = await supabase
    .from("agents_historique")
    .select("champ, ancienne_valeur, nouvelle_valeur, modifie_le")
    .eq("agent_id", agentId)
    .order("modifie_le", { ascending: false })
    .limit(30);
  if (error) throw error;
  return data ?? [];
}
