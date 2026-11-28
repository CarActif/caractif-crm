import { supabase } from "@/supabaseClient";

export async function fetchChargesFixes(moisISO) {
  const { data, error } = await supabase
    .from("charges_fixes")
    .select("id, mois, categorie, budget, reel")
    .eq("mois", moisISO)
    .order("categorie");
  if (error) throw error;
  return data ?? [];
}

export async function upsertChargeFixe({ mois, categorie, budget, reel }) {
  const { data: { session } } = await supabase.auth.getSession();
  const { data: agent } = await supabase
    .from("agents")
    .select("id")
    .eq("user_id", session?.user?.id)
    .maybeSingle();

  const { error } = await supabase
    .from("charges_fixes")
    .upsert(
      [{ mois, categorie, budget, reel, created_by: agent?.id ?? null, updated_at: new Date().toISOString() }],
      { onConflict: "mois,categorie" }
    );
  if (error) throw error;
}
