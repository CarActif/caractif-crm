import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/supabaseClient";

const JOURS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];
const hhmm = (t) => (t ? t.slice(0, 5) : "");

/** Emploi du temps hebdomadaire + absences d'un commercial, avec accès direct à son agenda. */
export default function PlanningAgent({ agentId, canEdit }) {
  const [plan, setPlan] = useState({});
  const [absences, setAbsences] = useState([]);
  const [edition, setEdition] = useState(false);
  const [brouillon, setBrouillon] = useState({});
  const [abs, setAbs] = useState({ date_debut: "", date_fin: "", motif: "Congé" });
  const [msg, setMsg] = useState(null);

  const charger = async () => {
    const [p, a] = await Promise.all([
      supabase.from("plannings_agents").select("jour_semaine, travaille, heure_debut, heure_fin, note").eq("agent_id", agentId),
      supabase.from("absences_agents").select("id, date_debut, date_fin, motif").eq("agent_id", agentId).gte("date_fin", new Date().toISOString().slice(0, 10)).order("date_debut"),
    ]);
    setPlan(Object.fromEntries((p.data ?? []).map((x) => [x.jour_semaine, x])));
    setAbsences(a.data ?? []);
  };
  useEffect(() => { charger(); }, [agentId]); // eslint-disable-line react-hooks/exhaustive-deps

  const ouvrirEdition = () => {
    setBrouillon(Object.fromEntries(JOURS.map((_, i) => {
      const x = plan[i + 1];
      return [i + 1, { travaille: x ? x.travaille : i < 5, heure_debut: hhmm(x?.heure_debut) || "09:00", heure_fin: hhmm(x?.heure_fin) || "18:00" }];
    })));
    setEdition(true);
  };
  const enregistrer = async () => {
    const rows = Object.entries(brouillon).map(([j, v]) => ({
      agent_id: agentId, jour_semaine: Number(j), travaille: v.travaille,
      heure_debut: v.travaille ? v.heure_debut : null, heure_fin: v.travaille ? v.heure_fin : null, modifie_le: new Date().toISOString(),
    }));
    const { error } = await supabase.from("plannings_agents").upsert(rows, { onConflict: "agent_id,jour_semaine" });
    setMsg(error ? `Erreur : ${error.message}` : "Emploi du temps enregistré.");
    if (!error) { setEdition(false); charger(); }
  };
  const ajouterAbsence = async (e) => {
    e.preventDefault();
    if (!abs.date_debut || !abs.date_fin) return;
    const { error } = await supabase.from("absences_agents").insert({ agent_id: agentId, ...abs });
    if (error) { setMsg(`Erreur : ${error.message}`); return; }
    setAbs({ date_debut: "", date_fin: "", motif: "Congé" }); charger();
  };
  const supprimerAbsence = async (id) => { await supabase.from("absences_agents").delete().eq("id", id); charger(); };

  const defini = Object.keys(plan).length > 0;
  return (
    <div className="glass-card p-4 space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="font-semibold text-lg text-slate-800">Emploi du temps</h2>
        <Link to={`/agenda?agent=${agentId}`} className="ml-auto px-4 py-1.5 rounded-xl bg-blue-600 text-white text-sm hover:bg-blue-700">📅 Voir son agenda</Link>
        {canEdit && !edition && <button type="button" onClick={ouvrirEdition} className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white/70 text-sm">Modifier</button>}
      </div>

      {!edition ? (
        <div className="grid grid-cols-7 gap-2 text-center text-sm">
          {JOURS.map((j, i) => {
            const x = plan[i + 1];
            return (
              <div key={j} className={`rounded-xl p-2 ${!defini ? "bg-slate-100 text-slate-400" : x?.travaille ? "bg-emerald-50 text-emerald-800" : "bg-slate-200 text-slate-500"}`}>
                <div className="font-semibold">{j}</div>
                <div className="text-xs">{!defini ? "—" : x?.travaille ? `${hhmm(x.heure_debut)}–${hhmm(x.heure_fin)}` : "Repos"}</div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="space-y-2">
          {JOURS.map((j, i) => {
            const v = brouillon[i + 1];
            return (
              <div key={j} className="flex flex-wrap items-center gap-3 text-sm">
                <span className="w-10 font-semibold">{j}</span>
                <label className="flex items-center gap-1"><input type="checkbox" checked={v.travaille} onChange={(e) => setBrouillon({ ...brouillon, [i + 1]: { ...v, travaille: e.target.checked } })} /> Travaille</label>
                {v.travaille && (
                  <>
                    <input type="time" className="glass-input py-1" value={v.heure_debut} onChange={(e) => setBrouillon({ ...brouillon, [i + 1]: { ...v, heure_debut: e.target.value } })} />
                    <span>→</span>
                    <input type="time" className="glass-input py-1" value={v.heure_fin} onChange={(e) => setBrouillon({ ...brouillon, [i + 1]: { ...v, heure_fin: e.target.value } })} />
                  </>
                )}
              </div>
            );
          })}
          <div className="flex gap-2 pt-1">
            <button type="button" onClick={enregistrer} className="px-4 py-1.5 rounded-xl bg-blue-600 text-white text-sm">Enregistrer</button>
            <button type="button" onClick={() => setEdition(false)} className="px-4 py-1.5 rounded-xl border border-slate-300 text-sm">Annuler</button>
          </div>
        </div>
      )}
      {!defini && !edition && <p className="text-xs text-slate-500">Aucun emploi du temps défini pour l'instant{canEdit ? " — cliquez sur « Modifier » pour le saisir." : "."}</p>}

      <div className="space-y-2 pt-1">
        <div className="text-sm font-semibold text-slate-700">Absences et congés à venir</div>
        {absences.map((a) => (
          <div key={a.id} className="flex items-center gap-3 rounded-lg bg-amber-50 px-3 py-1.5 text-sm text-amber-900">
            🏖️ {new Date(a.date_debut).toLocaleDateString("fr-FR")} → {new Date(a.date_fin).toLocaleDateString("fr-FR")} · {a.motif}
            {canEdit && <button type="button" className="ml-auto text-xs text-red-600 hover:underline" onClick={() => supprimerAbsence(a.id)}>Supprimer</button>}
          </div>
        ))}
        {absences.length === 0 && <p className="text-xs text-slate-400">Aucune absence prévue.</p>}
        {canEdit && (
          <form onSubmit={ajouterAbsence} className="flex flex-wrap items-center gap-2 text-sm">
            <input type="date" className="glass-input py-1" value={abs.date_debut} onChange={(e) => setAbs({ ...abs, date_debut: e.target.value })} />
            <span>→</span>
            <input type="date" className="glass-input py-1" value={abs.date_fin} min={abs.date_debut} onChange={(e) => setAbs({ ...abs, date_fin: e.target.value })} />
            <select className="glass-input py-1" value={abs.motif} onChange={(e) => setAbs({ ...abs, motif: e.target.value })}>
              {["Congé", "Maladie", "Formation", "Autre"].map((m) => <option key={m}>{m}</option>)}
            </select>
            <button type="submit" className="px-3 py-1 rounded-lg bg-slate-800 text-white">Ajouter</button>
          </form>
        )}
        {msg && <p className="text-xs text-emerald-700">{msg}</p>}
      </div>
    </div>
  );
}
