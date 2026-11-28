import { supabase } from "@/supabaseClient";

/** Sélection large pour l'espace gérant : tous les mandats, tous commerciaux confondus. */
const GERANT_MANDATS_SELECT =
  "id, marque, modele, statut, agent_id, contact_id, prix_net_vendeur, prix_affiche, commission_ttc, validation_requise, validated_by, validated_at, date_signature, date_publication, date_vente, contacts:contact_id (nom_complet)";

export async function fetchAllMandats() {
  const { data, error } = await supabase
    .from("mandats")
    .select(GERANT_MANDATS_SELECT)
    .order("date_signature", { ascending: false, nullsFirst: false });
  if (error) throw error;
  return data ?? [];
}

export async function updateMandatDates(mandatId, dates) {
  const { error } = await supabase.from("mandats").update(dates).eq("id", mandatId);
  if (error) throw error;
}

export async function validateMandat(mandatId, agentId) {
  const { error } = await supabase
    .from("mandats")
    .update({ validated_by: agentId, validated_at: new Date().toISOString() })
    .eq("id", mandatId);
  if (error) throw error;
}
