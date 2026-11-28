import { useEffect, useState } from "react";
import { supabase } from "@/supabaseClient";
import { uploadRh, ouvrirRh, fmtMois, euro } from "@/lib/rh";

/** Bulletins de paie. lecture = true pour le salarié (uniquement les bulletins publiés). */
export default function PaiesRh({ agentId, lecture = false }) {
  const [paies, setPaies] = useState([]);
  const [f, setF] = useState({ periode: "", brut: "", net_a_payer: "", publie: true });
  const [fichier, setFichier] = useState(null);
  const [msg, setMsg] = useState(null);

  const charger = async () => {
    const { data } = await supabase.from("rh_paies").select("*").eq("agent_id", agentId).order("periode", { ascending: false });
    setPaies(data ?? []);
  };
  useEffect(() => { charger(); }, [agentId]); // eslint-disable-line

  const ajouter = async (e) => {
    e.preventDefault();
    if (!f.periode || !fichier) { setMsg("Choisis le mois et le fichier du bulletin."); return; }
    try {
      const path = await uploadRh(agentId, "paies", fichier);
      const { error } = await supabase.from("rh_paies").upsert({
        agent_id: agentId, periode: f.periode + "-01", storage_path: path,
        brut: f.brut === "" ? null : Number(f.brut), net_a_payer: f.net_a_payer === "" ? null : Number(f.net_a_payer), publie: f.publie,
      }, { onConflict: "agent_id,periode" });
      if (error) throw error;
      setMsg("Bulletin enregistré."); setF({ periode: "", brut: "", net_a_payer: "", publie: true }); setFichier(null); e.target.reset(); charger();
    } catch (err) { setMsg("Échec : " + err.message); }
  };
  const supprimer = async (p) => {
    if (!window.confirm("Supprimer ce bulletin ? Les bulletins doivent être conservés plusieurs années.")) return;
    if (p.storage_path) await supabase.storage.from("rh-documents").remove([p.storage_path]);
    await supabase.from("rh_paies").delete().eq("id", p.id); charger();
  };

  return (
    <div className="space-y-4">
      {!lecture && (
        <form onSubmit={ajouter} className="glass-card p-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="text-sm"><span className="glass-label">Mois</span><input type="month" className="glass-input" value={f.periode} onChange={(e) => setF({ ...f, periode: e.target.value })} /></label>
          <label className="text-sm"><span className="glass-label">Brut (facultatif)</span><input type="number" step="0.01" className="glass-input" value={f.brut} onChange={(e) => setF({ ...f, brut: e.target.value })} /></label>
          <label className="text-sm"><span className="glass-label">Net à payer (facultatif)</span><input type="number" step="0.01" className="glass-input" value={f.net_a_payer} onChange={(e) => setF({ ...f, net_a_payer: e.target.value })} /></label>
          <label className="text-sm"><span className="glass-label">Bulletin (PDF)</span><input type="file" accept="application/pdf" className="glass-input" onChange={(e) => setFichier(e.target.files?.[0] ?? null)} /></label>
          <label className="text-sm flex items-center gap-2"><input type="checkbox" checked={f.publie} onChange={(e) => setF({ ...f, publie: e.target.checked })} /> Visible par le salarié</label>
          <div className="sm:col-span-2 lg:col-span-3 flex items-center gap-3">
            <button className="glass-btn-primary px-4 py-2 text-sm">Ajouter le bulletin</button>{msg && <span className="text-sm">{msg}</span>}
          </div>
        </form>
      )}
      <div className="glass-card p-4 overflow-x-auto">
        <table className="glass-table glass-card overflow-hidden">
          <thead><tr><th>Période</th><th>Brut</th><th>Net à payer</th>{!lecture && <th>Publié</th>}<th /></tr></thead>
          <tbody>
            {paies.map((p) => (
              <tr key={p.id} className="glass-table-row">
                <td className="capitalize">{fmtMois(p.periode)}</td><td>{euro(p.brut)}</td><td>{euro(p.net_a_payer)}</td>
                {!lecture && <td>{p.publie ? "Oui" : "Non"}</td>}
                <td className="whitespace-nowrap space-x-3">
                  {p.storage_path && <button className="text-xs text-blue-600 hover:underline" onClick={() => ouvrirRh(p.storage_path)}>Ouvrir</button>}
                  {!lecture && <button className="text-xs text-red-600 hover:underline" onClick={() => supprimer(p)}>Supprimer</button>}
                </td>
              </tr>
            ))}
            {paies.length === 0 && <tr><td colSpan={5} className="text-center glass-muted py-3">Aucun bulletin.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
