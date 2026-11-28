import { useEffect, useState } from "react";
import { supabase } from "../supabaseClient";

/** Cherche un autre mandat avec la même immatriculation ou le même VIN. */
export function useDoublonMandat(immatriculation, vin, excludeId) {
  const [doublon, setDoublon] = useState(null);
  useEffect(() => {
    const plaque = (immatriculation ?? "").trim();
    const v = (vin ?? "").trim();
    if (plaque.length < 5 && v.length < 17) { setDoublon(null); return; }
    let annule = false;
    const t = setTimeout(async () => {
      const filtres = [];
      if (plaque.length >= 5) filtres.push(`immatriculation.eq.${plaque}`);
      if (v.length === 17) filtres.push(`vin.eq.${v}`);
      if (!filtres.length) return;
      let q = supabase.from("mandats").select("id,marque,modele,immatriculation,statut").or(filtres.join(",")).limit(1);
      if (excludeId) q = q.neq("id", excludeId);
      const { data } = await q;
      if (!annule) setDoublon(data?.[0] ?? null);
    }, 500);
    return () => { annule = true; clearTimeout(t); };
  }, [immatriculation, vin, excludeId]);
  return doublon;
}
