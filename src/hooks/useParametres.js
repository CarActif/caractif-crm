import { useEffect, useState } from "react";
import { supabase } from "@/supabaseClient";

/** Valeurs de secours si la table `parametres_crm` est vide ou injoignable. */
export const PARAMETRES_DEFAUT = {
  objectif_ca_ht_defaut: 10000,
  ventes_min: 6,
  taux_chef_base: 1,
  taux_chef_objectif: 3,
  alerte_inactivite_jours: 3,
  alerte_retard_pct: 50,
  alerte_retard_jour: 15,
  taux_charges_commercial: 21.2,
  marge_garantie_pct: 50,
  part_commercial_garantie_pct: 50,
};

/** Paramètres modifiables depuis l'espace gérant (page « Paramètres »), sans toucher au code. */
export function useParametres() {
  const [p, setP] = useState(PARAMETRES_DEFAUT);
  useEffect(() => {
    let annule = false;
    supabase.from("parametres_crm").select("cle, valeur").then(({ data }) => {
      if (annule || !data?.length) return;
      setP({ ...PARAMETRES_DEFAUT, ...Object.fromEntries(data.map((r) => [r.cle, Number(r.valeur)])) });
    });
    return () => { annule = true; };
  }, []);
  return p;
}
