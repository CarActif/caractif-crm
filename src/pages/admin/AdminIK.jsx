import { useEffect, useState } from "react";
import { supabase } from "@/supabaseClient";
import { STATUTS_IK, fmtMois, euro } from "@/lib/rh";

/** Vue globale des notes de frais IK, avec validation. */
export default function AdminIK() {
  const [lignes, setLignes] = useState([]);
  const [filtre, setFiltre] = useState("soumis");
  const charger = async () => {
    const { data } = await supabase.from("rh_ik").select("*, agents:agent_id ( prenom, nom )").order("mois", { ascending: false });
    setLignes(data ?? []);
  };
  useEffect(() => { charger(); }, []);
  const statut = async (l, s) => {
    let commentaire_rh = l.commentaire_rh;
    if (s === "refuse") commentaire_rh = window.prompt("Motif du refus :") ?? "";
    await supabase.from("rh_ik").update({ statut: s, commentaire_rh }).eq("id", l.id); charger();
  };
  const liste = lignes.filter((l) => !filtre || l.statut === filtre);
  const total = liste.reduce((s, l) => s + Number(l.montant ?? 0), 0);
  return (
    <div className="glass-page glass-page-inner space-y-4">
      <h1 className="glass-heading">Indemnités kilométriques</h1>
      <div className="flex gap-3 items-center flex-wrap">
        <select className="glass-input sm:w-56" value={filtre} onChange={(e) => setFiltre(e.target.value)}>
          <option value="">Tous les statuts</option>
          {Object.entries(STATUTS_IK).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <span className="text-sm glass-muted">{liste.length} note(s) - total {euro(total)}</span>
      </div>
      <div className="glass-card p-4 overflow-x-auto">
        <table className="glass-table glass-card overflow-hidden">
          <thead><tr><th>Salarié</th><th>Mois</th><th>Km</th><th>Indemnité</th><th>Statut</th><th /></tr></thead>
          <tbody>
            {liste.map((l) => (
              <tr key={l.id} className="glass-table-row">
                <td>{l.agents?.prenom} {l.agents?.nom}</td><td className="capitalize">{fmtMois(l.mois)}</td><td>{l.km}</td><td className="font-medium">{euro(l.montant)}</td><td>{STATUTS_IK[l.statut]}</td>
                <td className="space-x-3 text-xs whitespace-nowrap">
                  {l.statut === "soumis" && <><button className="text-slate-800 hover:underline" onClick={() => statut(l, "valide")}>Valider</button><button className="text-red-600 hover:underline" onClick={() => statut(l, "refuse")}>Refuser</button></>}
                  {l.statut === "valide" && <button className="text-slate-800 hover:underline" onClick={() => statut(l, "paye")}>Marquer payée</button>}
                </td>
              </tr>
            ))}
            {liste.length === 0 && <tr><td colSpan={6} className="text-center glass-muted py-3">Rien à afficher.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
