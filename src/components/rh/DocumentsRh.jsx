import { useEffect, useState } from "react";
import { supabase } from "@/supabaseClient";
import { TYPES_DOCUMENT, labelType, uploadRh, ouvrirRh, fmtDate, joursAvant, documentsManquants } from "@/lib/rh";

/** Documents du dossier. lecture = true : le salarié ne voit que les documents partagés. */
export default function DocumentsRh({ agentId, dossier, lecture = false, onLoaded }) {
  const [docs, setDocs] = useState([]);
  const [f, setF] = useState({ type: "piece_identite", titre: "", date_document: "", date_expiration: "", visible_salarie: false });
  const [fichier, setFichier] = useState(null);
  const [msg, setMsg] = useState(null);
  const [envoi, setEnvoi] = useState(false);

  const charger = async () => {
    const { data } = await supabase.from("rh_documents").select("*").eq("agent_id", agentId).order("created_at", { ascending: false });
    setDocs(data ?? []); onLoaded?.(data ?? []);
  };
  useEffect(() => { charger(); }, [agentId]); // eslint-disable-line

  const type = TYPES_DOCUMENT.find((t) => t.value === f.type);
  const ajouter = async (e) => {
    e.preventDefault();
    if (!fichier) { setMsg("Choisis un fichier."); return; }
    setEnvoi(true);
    try {
      const path = await uploadRh(agentId, "documents", fichier);
      const { data: { user } } = await supabase.auth.getUser();
      const { error } = await supabase.from("rh_documents").insert({
        agent_id: agentId, type: f.type, titre: f.titre || fichier.name, storage_path: path,
        date_document: f.date_document || null, date_expiration: f.date_expiration || null,
        visible_salarie: f.visible_salarie, uploaded_by: user?.id ?? null,
      });
      if (error) throw error;
      setF({ ...f, titre: "", date_document: "", date_expiration: "", visible_salarie: false }); setFichier(null); setMsg("Document ajouté.");
      e.target.reset(); charger();
    } catch (err) { setMsg("Échec : " + err.message); }
    setEnvoi(false);
  };
  const basculer = async (d) => { await supabase.from("rh_documents").update({ visible_salarie: !d.visible_salarie }).eq("id", d.id); charger(); };
  const supprimer = async (d) => {
    if (!window.confirm("Supprimer ce document ?")) return;
    if (d.storage_path) await supabase.storage.from("rh-documents").remove([d.storage_path]);
    await supabase.from("rh_documents").delete().eq("id", d.id); charger();
  };
  const manquants = lecture ? [] : documentsManquants(dossier, docs);

  return (
    <div className="space-y-4">
      {!lecture && (
        <div className="glass-card p-4">
          <h2 className="font-semibold text-slate-800 mb-1">Complétude du dossier</h2>
          {manquants.length === 0 ? <p className="text-sm">Tous les documents requis sont présents.</p>
            : <p className="text-sm">Manquant : {manquants.map((m) => m.label).join(", ")}.</p>}
        </div>
      )}
      {!lecture && (
        <form onSubmit={ajouter} className="glass-card p-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <label className="text-sm"><span className="glass-label">Type</span>
            <select className="glass-input" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value, visible_salarie: !!TYPES_DOCUMENT.find((t) => t.value === e.target.value)?.partage })}>
              {TYPES_DOCUMENT.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select></label>
          <label className="text-sm"><span className="glass-label">Titre (facultatif)</span><input className="glass-input" value={f.titre} onChange={(e) => setF({ ...f, titre: e.target.value })} /></label>
          <label className="text-sm"><span className="glass-label">Date du document</span><input type="date" className="glass-input" value={f.date_document} onChange={(e) => setF({ ...f, date_document: e.target.value })} /></label>
          {type?.expire && <label className="text-sm"><span className="glass-label">Date d'expiration</span><input type="date" className="glass-input" value={f.date_expiration} onChange={(e) => setF({ ...f, date_expiration: e.target.value })} /></label>}
          <label className="text-sm"><span className="glass-label">Fichier</span><input type="file" className="glass-input" onChange={(e) => setFichier(e.target.files?.[0] ?? null)} /></label>
          <label className="text-sm flex items-end gap-2"><input type="checkbox" checked={f.visible_salarie} onChange={(e) => setF({ ...f, visible_salarie: e.target.checked })} /> Visible par le salarié</label>
          <div className="sm:col-span-2 lg:col-span-3 flex items-center gap-3">
            <button className="glass-btn-primary px-4 py-2 text-sm disabled:opacity-60" disabled={envoi}>{envoi ? "Envoi..." : "Ajouter le document"}</button>
            {msg && <span className="text-sm">{msg}</span>}
          </div>
        </form>
      )}
      <div className="glass-card p-4 overflow-x-auto">
        <table className="glass-table glass-card overflow-hidden">
          <thead><tr><th>Type</th><th>Titre</th><th>Date</th><th>Expiration</th>{!lecture && <th>Visible salarié</th>}<th /></tr></thead>
          <tbody>
            {docs.map((d) => {
              const j = joursAvant(d.date_expiration);
              return (
                <tr key={d.id} className="glass-table-row">
                  <td>{labelType(d.type)}</td><td>{d.titre}</td><td>{fmtDate(d.date_document)}</td>
                  <td className={j != null && j < 0 ? "text-red-600 font-medium" : j != null && j <= 60 ? "text-amber-700 font-medium" : ""}>{fmtDate(d.date_expiration)}</td>
                  {!lecture && <td><input type="checkbox" checked={d.visible_salarie} onChange={() => basculer(d)} /></td>}
                  <td className="whitespace-nowrap space-x-3">
                    {d.storage_path && <button className="text-xs text-blue-600 hover:underline" onClick={() => ouvrirRh(d.storage_path)}>Ouvrir</button>}
                    {!lecture && <button className="text-xs text-red-600 hover:underline" onClick={() => supprimer(d)}>Supprimer</button>}
                  </td>
                </tr>
              );
            })}
            {docs.length === 0 && <tr><td colSpan={6} className="text-center glass-muted py-3">Aucun document.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
