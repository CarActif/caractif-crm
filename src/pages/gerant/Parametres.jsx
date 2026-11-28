import { useEffect, useState } from "react";
import { supabase } from "@/supabaseClient";
import { useCurrentAgent } from "@/context/CurrentAgentContext";
import { PARAMETRES_DEFAUT } from "@/hooks/useParametres";

const GROUPES = [
  { titre: "Objectifs", cles: [["objectif_ca_ht_defaut", "€ HT"], ["ventes_min", "ventes"]] },
  { titre: "Net estimé du commercial", cles: [["taux_charges_commercial", "%"]] },
  { titre: "Garanties (marge et part du commercial)", cles: [["marge_garantie_pct", "%"], ["part_commercial_garantie_pct", "%"]] },
  { titre: "Commission du chef de secteur", cles: [["taux_chef_base", "%"], ["taux_chef_objectif", "%"]] },
  { titre: "Alertes pour le chef de secteur", cles: [["alerte_inactivite_jours", "jours"], ["alerte_retard_pct", "%"], ["alerte_retard_jour", "du mois"]] },
];

/** Réglages du CRM modifiables sans toucher au code (gérant uniquement). */
export default function Parametres() {
  const { agent } = useCurrentAgent();
  const [lignes, setLignes] = useState({});
  const [valeurs, setValeurs] = useState({});
  const [msg, setMsg] = useState(null);

  useEffect(() => {
    supabase.from("parametres_crm").select("cle, valeur, libelle").then(({ data }) => {
      const l = Object.fromEntries((data ?? []).map((r) => [r.cle, r]));
      setLignes(l);
      setValeurs(Object.fromEntries(Object.keys(PARAMETRES_DEFAUT).map((k) => [k, l[k]?.valeur ?? PARAMETRES_DEFAUT[k]])));
    });
  }, []);

  const enregistrer = async () => {
    const rows = Object.entries(valeurs).map(([cle, v]) => ({
      cle, valeur: Number(v), libelle: lignes[cle]?.libelle ?? null, modifie_le: new Date().toISOString(), modifie_par: agent?.id ?? null,
    }));
    const { error } = await supabase.from("parametres_crm").upsert(rows, { onConflict: "cle" });
    setMsg(error ? `Erreur : ${error.message}` : "Paramètres enregistrés. Ils s'appliquent immédiatement.");
  };

  return (
    <div className="glass-page glass-page-inner space-y-4 max-w-3xl">
      <h1 className="glass-heading">Paramètres du CRM</h1>
      <p className="text-sm glass-muted">Tout ce qui se règle ici s'applique tout de suite, sans modification du code.</p>
      {GROUPES.map((g) => (
        <div key={g.titre} className="glass-card p-4 space-y-3">
          <h2 className="font-semibold text-slate-800">{g.titre}</h2>
          {g.cles.map(([cle, unite]) => (
            <label key={cle} className="flex flex-wrap items-center gap-3 text-sm">
              <span className="flex-1 min-w-[16rem] text-slate-700">{lignes[cle]?.libelle ?? cle}</span>
              <input type="number" min="0" step="any" className="glass-input w-28 py-1" value={valeurs[cle] ?? ""} onChange={(e) => setValeurs({ ...valeurs, [cle]: e.target.value })} />
              <span className="w-16 text-slate-500">{unite}</span>
            </label>
          ))}
        </div>
      ))}
      <div className="flex items-center gap-3">
        <button type="button" onClick={enregistrer} className="px-4 py-2 rounded-xl bg-blue-600 text-white hover:bg-blue-700">Enregistrer</button>
        {msg && <span className="text-sm text-emerald-700">{msg}</span>}
      </div>
    </div>
  );
}
