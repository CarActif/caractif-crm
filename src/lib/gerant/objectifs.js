import { supabase } from "@/supabaseClient";
import { toLocalISODate } from "@/lib/gerant/dateIso";

export async function fetchObjectifs() {
  const { data, error } = await supabase
    .from("objectifs_ventes")
    .select("id, statut_contrat, ca_cible, ventes_cible, date_effet, created_at")
    .order("date_effet", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function createObjectif({ statut_contrat, ca_cible, ventes_cible, date_effet }) {
  const { data: { session } } = await supabase.auth.getSession();
  const { data: agent } = await supabase
    .from("agents")
    .select("id")
    .eq("user_id", session?.user?.id)
    .maybeSingle();

  const { error } = await supabase.from("objectifs_ventes").insert([{
    statut_contrat: statut_contrat || null,
    ca_cible: ca_cible || null,
    ventes_cible: ventes_cible || null,
    date_effet,
    created_by: agent?.id ?? null,
  }]);
  if (error) throw error;
}

export async function deleteObjectif(id) {
  const { error } = await supabase.from("objectifs_ventes").delete().eq("id", id);
  if (error) throw error;
}

/**
 * Objectif "actif" à une date donnée pour un statut_contrat (ou l'objectif
 * global si statutContrat est null) : la ligne dont date_effet est la plus
 * récente sans dépasser `atDate`. Un changement en cours de mois ne modifie
 * donc jamais rétroactivement la progression déjà affichée avant sa date
 * d'effet.
 */
export function objectifActif(objectifs, statutContrat, atDate = new Date()) {
  const atIso = toLocalISODate(atDate);
  return (objectifs ?? [])
    .filter((o) => (o.statut_contrat ?? null) === (statutContrat ?? null))
    .filter((o) => o.date_effet <= atIso)
    .sort((a, b) => (a.date_effet < b.date_effet ? 1 : -1))[0] ?? null;
}
