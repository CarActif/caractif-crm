import { supabase } from "@/supabaseClient";

const CV_BUCKET = "candidatures-cv";
const CV_SIGNED_URL_TTL_SECONDS = 60 * 5;

// --- Postes -----------------------------------------------------------

export async function fetchPostes() {
  const { data, error } = await supabase
    .from("postes")
    .select("id, titre, description, type_contrat, lieu, statut, created_at")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function createPoste({ titre, description, type_contrat, lieu }) {
  const { data: { session } } = await supabase.auth.getSession();
  const { data: agent } = await supabase
    .from("agents")
    .select("id")
    .eq("user_id", session?.user?.id)
    .maybeSingle();

  const { error } = await supabase.from("postes").insert([{
    titre,
    description,
    type_contrat,
    lieu,
    created_by: agent?.id ?? null,
  }]);
  if (error) throw error;
}

export async function updatePoste(id, fields) {
  const { error } = await supabase.from("postes").update(fields).eq("id", id);
  if (error) throw error;
}

export async function togglePosteStatut(id, statutActuel) {
  const nextStatut = statutActuel === "ouvert" ? "ferme" : "ouvert";
  await updatePoste(id, { statut: nextStatut });
}

export async function deletePoste(id) {
  const { error } = await supabase.from("postes").delete().eq("id", id);
  if (error) throw error;
}

// --- Candidatures -------------------------------------------------------

export async function fetchCandidatures() {
  const { data, error } = await supabase
    .from("candidatures")
    .select(`
      id, poste_id, nom, telephone, email, message, cv_path, statut, notes, created_at,
      postes:poste_id ( titre )
    `)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function updateCandidatureStatut(id, statut) {
  const { error } = await supabase.from("candidatures").update({ statut }).eq("id", id);
  if (error) throw error;
}

export async function updateCandidatureNotes(id, notes) {
  const { error } = await supabase.from("candidatures").update({ notes }).eq("id", id);
  if (error) throw error;
}

/**
 * URL signée temporaire pour consulter un CV — jamais d'URL publique
 * puisque le bucket candidatures-cv est privé (RLS : lecture réservée au
 * gérant via public.is_gerant() côté storage.objects).
 */
export async function getCvSignedUrl(cvPath) {
  const { data, error } = await supabase.storage
    .from(CV_BUCKET)
    .createSignedUrl(cvPath, CV_SIGNED_URL_TTL_SECONDS);
  if (error) throw error;
  return data.signedUrl;
}
