import { useEffect, useState } from "react";
import { supabase } from "@/supabaseClient";
import { TYPES_ABSENCE, fmtDate } from "@/lib/rh";

export default function AdminAbsences() {
  const [lignes, setLignes] = useState([]);
  const [filtre, setFiltre] = useState("demande");
  const charger = async () => {
    const { data } = await supabase.from("rh_absences").select("*, agents:agent_id ( prenom, nom )").order("date_debut", { ascending: false });
    setLignes(data ?? []);
  };
  useEffect(() => { charger(); }, []);
  const decider = async (l, statut) => { await supabase.from("rh_absences").update({ statut }).eq("id", l.id); charger(); };
  const liste = lignes.filter((l) => !filtre || l.statut === filtre);
  return (
    <div className="glass-page glass-page-inner space-y-4">
      <h1 className="glass-heading">Congés et absences</h1>
      <select className="glass-input sm:w-56" value={filtre} onChange={(e) => setFiltre(e.target.value)}>
        <option value="">Toutes</option><option value="demande">En attente</option><option value="accepte">Accordées</option><option value="refuse">Refusées</option>
      </select>
      <div className="glass-card p-4 overflow-x-auto">
        <table className="glass-table glass-card overflow-hidden">
          <thead><tr><th>Salarié</th><th>Type</th><th>Du</th><th>Au</th><th>Jours</th><th>Statut</th><th /></tr></thead>
          <tbody>
            {liste.map((l) => (
              <tr key={l.id} className="glass-table-row">
                <td>{l.agents?.prenom} {l.agents?.nom}</td><td>{TYPES_ABSENCE.find((t) => t.value === l.type)?.label ?? l.type}</td>
                <td>{fmtDate(l.date_debut)}</td><td>{fmtDate(l.date_fin)}</td><td>{l.nb_jours}</td>
                <td>{{ demande: "En attente", accepte: "Accordé", refuse: "Refusé" }[l.statut]}</td>
                <td className="space-x-3 text-xs whitespace-nowrap">
                  {l.statut === "demande" && <><button className="text-slate-800 hover:underline" onClick={() => decider(l, "accepte")}>Accorder</button><button className="text-red-600 hover:underline" onClick={() => decider(l, "refuse")}>Refuser</button></>}
                </td>
              </tr>
            ))}
            {liste.length === 0 && <tr><td colSpan={7} className="text-center glass-muted py-3">Rien à afficher.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
