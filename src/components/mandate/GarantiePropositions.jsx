import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../../supabaseClient";
import { useParametres } from "../../hooks/useParametres";
import { calculerOffres } from "../../lib/garanties";

const eur = (n) => `${Number(n).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
let cache = null;
async function charger() {
  if (cache) return cache;
  const [a, b, c] = await Promise.all([
    supabase.from("garantie_niveaux").select("*").order("ordre"),
    supabase.from("garantie_tarifs").select("*"),
    supabase.from("garantie_options").select("*"),
  ]);
  if (a.error || b.error || c.error) return null;
  cache = { niveaux: a.data, tarifs: b.data, options: c.data };
  return cache;
}

/** Extensions de garantie possibles pour ce véhicule, avec le prix client TTC et le gain du commercial. */
export default function GarantiePropositions({ annee, km }) {
  const p = useParametres();
  const [data, setData] = useState(null);
  useEffect(() => { charger().then(setData); }, []);
  const age = annee ? Math.max(0, new Date().getFullYear() - Number(annee)) : null;
  const offres = useMemo(() => {
    if (!data || age == null || km === "" || km == null) return [];
    return calculerOffres({ age, km: Number(km), ...data, margePct: Number(p.marge_garantie_pct), partPct: Number(p.part_commercial_garantie_pct), tvaPct: Number(p.tva_garantie_pct) })
      .filter((o) => o.eligible)
      .map((o) => ({ niveau: o.niveau, ligne: o.offres.find((l) => !l.incluse && l.duree >= 12) ?? o.offres.filter((l) => !l.incluse).slice(-1)[0] }))
      .filter((o) => o.ligne);
  }, [data, age, km, p]);

  if (!data || age == null || km === "" || km == null) return <p className="mt-3 text-xs text-slate-500">Renseignez l'année et le kilométrage pour voir les extensions possibles.</p>;
  if (!offres.length) return <p className="mt-3 text-xs text-slate-500">Aucune extension disponible pour ce véhicule.</p>;
  return (
    <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50/60 p-3">
      <p className="mb-1 text-sm font-medium text-emerald-900">Extensions à proposer à l'acheteur</p>
      <p className="mb-2 text-xs text-slate-600">La Classique 3 mois est offerte : <strong className="text-red-600">aucune commission pour vous</strong>. Une option dessus rend la garantie payante en entier.</p>
      <ul className="space-y-1 text-sm">
        {offres.map(({ niveau, ligne }) => (
          <li key={niveau.code} className="flex flex-wrap justify-between gap-2">
            <span>{niveau.nom}, {ligne.duree} mois : <strong>{eur(ligne.prixTtc)} TTC</strong></span>
            <span className="text-emerald-700">Ma commission : {eur(ligne.commission)}</span>
          </li>
        ))}
      </ul>
      <Link to="/garanties" className="mt-2 inline-block text-xs text-emerald-800 underline">Voir toutes les durées et options</Link>
    </div>
  );
}
