import { useEffect, useState } from "react";
import { supabase } from "@/supabaseClient";
import { CHECKLISTS, documentsManquants, estVDI } from "@/lib/rh";

export default function ChecklistRh({ agentId }) {
  const [faits, setFaits] = useState({});
  const [auto, setAuto] = useState({});
  const charger = async () => {
    const { data } = await supabase.from("rh_checklists").select("phase, item, fait").eq("agent_id", agentId);
    setFaits(Object.fromEntries((data ?? []).map((r) => [`${r.phase}:${r.item}`, r.fait])));
  };
  // Cases déduites des données du dossier (documents, dates, matériel...)
  const deduire = async () => {
    const [d, docs, urg, rem] = await Promise.all([
      supabase.from("rh_dossiers").select("*").eq("agent_id", agentId).maybeSingle(),
      supabase.from("rh_documents").select("type").eq("agent_id", agentId),
      supabase.from("rh_urgences").select("id").eq("agent_id", agentId),
      supabase.from("rh_remises").select("statut").eq("agent_id", agentId),
    ]);
    const dossier = d.data ?? {}; const types = new Set((docs.data ?? []).map((x) => x.type));
    const manquants = documentsManquants(dossier, docs.data ?? []);
    const remises = rem.data ?? [];
    setAuto({
      "arrivee:pieces": !!d.data && manquants.length === 0,
      "arrivee:contrat": types.has("contrat"),
      "arrivee:dpae": !!dossier.dpae_date || estVDI(dossier),
      "arrivee:registre": !!dossier.registre_inscrit || estVDI(dossier),
      "arrivee:mutuelle": !!dossier.mutuelle_statut || estVDI(dossier),
      "arrivee:vip": !!(dossier.vip_date || dossier.vip_prochaine) || estVDI(dossier),
      "arrivee:cles": remises.length > 0,
      "arrivee:urgence": (urg.data ?? []).length > 0,
      "arrivee:vehicule": ["carte_grise", "assurance_vehicule", "permis_conduire"].every((t) => types.has(t)),
      "arrivee:charte": types.has("charte_confidentialite"),
      "depart:restitution": remises.length > 0 && remises.every((r) => r.statut !== "remis"),
      "depart:registre_sortie": !!dossier.date_sortie && !!dossier.registre_inscrit,
    });
  };
  useEffect(() => { charger(); deduire(); }, [agentId]); // eslint-disable-line

  const basculer = async (phase, item) => {
    const fait = !faits[`${phase}:${item}`];
    setFaits((x) => ({ ...x, [`${phase}:${item}`]: fait }));
    await supabase.from("rh_checklists").upsert({ agent_id: agentId, phase, item, fait, date_fait: fait ? new Date().toISOString().slice(0, 10) : null }, { onConflict: "agent_id,phase,item" });
  };
  const bloc = (phase, titre) => {
    const items = CHECKLISTS[phase];
    const ok = (k) => !!(faits[`${phase}:${k}`] || auto[`${phase}:${k}`]);
    const n = items.filter(([k]) => ok(k)).length;
    return (
      <div className="glass-card p-4 space-y-2">
        <h2 className="font-semibold text-slate-800">{titre} <span className="text-sm font-normal glass-muted">({n}/{items.length})</span></h2>
        {items.map(([k, label]) => (
          <label key={k} className="flex items-center gap-2 text-sm cursor-pointer">
            <input type="checkbox" checked={ok(k)} disabled={!!auto[`${phase}:${k}`]} onChange={() => basculer(phase, k)} /> {label}{auto[`${phase}:${k}`] ? <span className="text-xs glass-muted">(automatique)</span> : null}
          </label>
        ))}
      </div>
    );
  };
  return <div className="grid gap-4 lg:grid-cols-2">{bloc("arrivee", "Checklist d'arrivée")}{bloc("depart", "Checklist de départ")}</div>;
}
