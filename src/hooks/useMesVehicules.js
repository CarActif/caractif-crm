import { useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchMesVehicules } from "@/lib/fetchMesVehicules";
import { useCurrentAgent } from "@/context/CurrentAgentContext";

/**
 * Mandats de l'utilisateur connecté, partagés entre Dashboard et "Mes mandats".
 * La clé contient l'id utilisateur : aucun mélange possible entre deux comptes.
 */
export function useMesVehicules() {
  const { session } = useCurrentAgent();
  const userId = session?.user?.id ?? null;
  const qc = useQueryClient();
  const key = ["mes-mandats", userId];

  const query = useQuery({
    queryKey: key,
    queryFn: fetchMesVehicules,
    enabled: !!userId,
    // Affiche tout de suite la liste en cache, puis la rafraîchit en arrière-plan à chaque
    // visite (les mandats sont modifiés depuis plusieurs écrans : jamais de donnée périmée).
    staleTime: 0,
  });

  return {
    ...query,
    mandats: query.data ?? [],
    queryKey: key,
    /** Modifie la liste en cache (mise à jour optimiste). */
    setMandats: (fn) => qc.setQueryData(key, (old) => fn(old ?? [])),
    rafraichir: () => qc.invalidateQueries({ queryKey: key }),
  };
}
