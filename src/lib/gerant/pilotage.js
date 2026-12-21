// Données du pilotage financier. Lecture et écriture réservées au gérant (RLS is_gerant()).
import { supabase } from "@/supabaseClient";

const versDoc = (l) => ({ id: l.id, name: l.nom, at: Number(l.ordre) || 0, cells: l.cellules || {}, rows: l.lignes || [] });

export async function chargerValeurs() {
  const { data, error } = await supabase.from("pilotage_modele").select("valeurs").eq("id", "mix_v1").maybeSingle();
  if (error) throw error;
  if (!data) throw new Error("Modèle de pilotage introuvable");
  return data.valeurs;
}

export async function chargerScenarios() {
  const { data, error } = await supabase.from("pilotage_scenarios").select("id, nom, cellules, lignes, ordre").order("ordre");
  if (error) throw error;
  return (data || []).map(versDoc);
}

export async function enregistrerScenario(d) {
  // .select() : si les droits bloquent l'écriture, on reçoit une erreur au lieu d'un faux « Enregistré ».
  const { error } = await supabase
    .from("pilotage_scenarios")
    .upsert({ id: d.id, nom: d.name, ordre: d.at, cellules: d.cells, lignes: d.rows, maj_le: new Date().toISOString() })
    .select("id")
    .single();
  if (error) throw error;
}

export async function supprimerScenario(id) {
  const { error } = await supabase.from("pilotage_scenarios").delete().eq("id", id);
  if (error) throw error;
}
