import { useEffect, useState } from "react";
import { supabase } from "@/supabaseClient";
import { useCurrentAgent } from "@/context/CurrentAgentContext";

/** Nombre de demandes de feu vert à valider (pastille du menu, chef et gérant). */
export default function useFeuxVertsEnAttente() {
  const { agent, isGerant, isChef } = useCurrentAgent();
  const [nb, setNb] = useState(0);
  useEffect(() => {
    if (!agent?.id || !(isGerant || isChef)) return undefined;
    let vivant = true;
    const lire = async () => {
      const { count, error } = await supabase.from("feux_verts").select("id", { count: "exact", head: true }).eq("statut", "en_attente").neq("agent_id", agent.id);
      if (vivant && !error) setNb(count ?? 0);
    };
    lire();
    const t = setInterval(lire, 60000);
    window.addEventListener("feux-verts:maj", lire);
    return () => { vivant = false; clearInterval(t); window.removeEventListener("feux-verts:maj", lire); };
  }, [agent?.id, isGerant, isChef]);
  return nb;
}
