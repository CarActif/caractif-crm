import { supabase } from "@/supabaseClient";

const LEAD_COLUMNS =
  "id, nom, prenom, telephone, email, code_postal, departement, message, statut, commercial_id, attribuee_le, notes, created_at, updated_at";

export async function fetchNouvellesDemandes() {
  const { data, error } = await supabase
    .from("demandes_contact")
    .select(LEAD_COLUMNS)
    .eq("statut", "nouvelle")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function fetchMesLeads(agentId) {
  const { data, error } = await supabase
    .from("demandes_contact")
    .select(LEAD_COLUMNS)
    .eq("commercial_id", agentId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

/**
 * Attribution atomique : l'UPDATE ne touche la ligne que si elle est
 * encore libre (commercial_id IS NULL). Si un collègue l'a prise entre
 * temps, 0 ligne n'est modifiée et .single() lève une erreur PGRST116
 * qu'on traduit en `{ taken: true }` pour l'UI plutôt que de la propager.
 */
export async function takeLead(leadId, agentId) {
  const { data, error } = await supabase
    .from("demandes_contact")
    .update({ commercial_id: agentId, statut: "attribuee", attribuee_le: new Date().toISOString() })
    .eq("id", leadId)
    .is("commercial_id", null)
    .select(LEAD_COLUMNS)
    .single();

  if (error) {
    if (error.code === "PGRST116") return { taken: true, lead: null };
    throw error;
  }
  return { taken: false, lead: data };
}

export async function updateLeadStatut(leadId, statut) {
  const { error } = await supabase.from("demandes_contact").update({ statut }).eq("id", leadId);
  if (error) throw error;
}

export async function updateLeadNotes(leadId, notes) {
  const { error } = await supabase.from("demandes_contact").update({ notes }).eq("id", leadId);
  if (error) throw error;
}

// --- Réservé au gérant (is_gerant() côté RLS) ------------------------------

export async function fetchAllDemandes() {
  const { data, error } = await supabase
    .from("demandes_contact")
    .select(`${LEAD_COLUMNS}, agents:commercial_id ( id, prenom, nom )`)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function reassignDemande(leadId, agentId) {
  const { error } = await supabase
    .from("demandes_contact")
    .update({ commercial_id: agentId, statut: "attribuee", attribuee_le: new Date().toISOString() })
    .eq("id", leadId);
  if (error) throw error;
}

export async function releaseDemande(leadId) {
  const { error } = await supabase
    .from("demandes_contact")
    .update({ commercial_id: null, statut: "nouvelle", attribuee_le: null })
    .eq("id", leadId);
  if (error) throw error;
}

/**
 * Suppression définitive — réservée au gérant (policy RLS "demandes_contact_delete_gerant").
 * Piège RLS : un DELETE bloqué par une policy n'est PAS une erreur Postgres, il supprime
 * juste 0 ligne en silence (contrairement à un INSERT, qui lève une vraie exception). Sans le
 * .select() + la vérification de `data.length`, un gérant mal authentifié ou une policy pas
 * encore appliquée en base donnerait l'impression que "ça marche" alors que rien n'est supprimé.
 */
export async function deleteDemande(leadId) {
  const { data, error } = await supabase.from("demandes_contact").delete().eq("id", leadId).select("id");
  if (error) throw error;
  if (!data || data.length === 0) {
    throw new Error(
      "Aucune ligne supprimée — la policy RLS de suppression n'a peut-être pas été appliquée en base, ou vous n'êtes pas connecté en tant que gérant."
    );
  }
}
