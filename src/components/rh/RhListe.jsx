import { useEffect, useState } from "react";
import { supabase } from "@/supabaseClient";

/**
 * Liste générique (table + formulaire d'ajout) pour une table rh_* liée à un agent.
 * champs: [{ key, label, type: text|date|number|textarea|checkbox|select, options, requis, defaut }]
 * colonnes: [{ key, label, rendu?(ligne) }]
 */
export default function RhListe({ table, agentId, titre, champs, colonnes, ordre = "created_at", extra, peutAjouter = true, peutSupprimer = true, filtre, aide }) {
  const vide = Object.fromEntries(champs.map((c) => [c.key, c.defaut ?? (c.type === "checkbox" ? false : "")]));
  const [lignes, setLignes] = useState([]);
  const [form, setForm] = useState(vide);
  const [ouvert, setOuvert] = useState(false);
  const [msg, setMsg] = useState(null);

  const charger = async () => {
    let q = supabase.from(table).select("*").eq("agent_id", agentId).order(ordre, { ascending: false });
    if (filtre) q = filtre(q);
    const { data } = await q;
    setLignes(data ?? []);
  };
  useEffect(() => { charger(); }, [agentId, table]); // eslint-disable-line

  const enregistrer = async (e) => {
    e.preventDefault();
    const manquant = champs.find((c) => c.requis && (form[c.key] === "" || form[c.key] == null));
    if (manquant) { setMsg(`Champ obligatoire : ${manquant.label}`); return; }
    const payload = { agent_id: agentId };
    champs.forEach((c) => { let v = form[c.key]; if ((v === "" || v == null) && c.auto) v = c.auto(form); payload[c.key] = v === "" ? null : c.type === "number" && v !== null ? Number(v) : v; });
    const { error } = await supabase.from(table).insert(payload);
    if (error) { setMsg("Échec : " + error.message); return; }
    setMsg(null); setForm(vide); setOuvert(false); charger();
  };
  const supprimer = async (id) => {
    if (!window.confirm("Supprimer cette ligne ?")) return;
    await supabase.from(table).delete().eq("id", id);
    charger();
  };
  const maj = async (id, patch) => { await supabase.from(table).update(patch).eq("id", id); charger(); };

  const champ = (c) => {
    const v = form[c.key];
    const set = (val) => setForm((f) => ({ ...f, [c.key]: val }));
    if (c.type === "select") return (
      <select className="glass-input" value={v} onChange={(e) => set(e.target.value)}>
        <option value="">-</option>
        {c.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>);
    if (c.type === "textarea") return <textarea className="glass-input" rows={2} value={v} onChange={(e) => set(e.target.value)} />;
    if (c.type === "checkbox") return <input type="checkbox" checked={!!v} onChange={(e) => set(e.target.checked)} />;
    return (
      <>
        <input className="glass-input" type={c.type || "text"} step={c.type === "number" ? "any" : undefined} value={v} list={c.suggestions ? `sug-${table}-${c.key}` : undefined} placeholder={c.auto ? "Calculé automatiquement si vide" : undefined} onChange={(e) => set(e.target.value)} />
        {c.suggestions && <datalist id={`sug-${table}-${c.key}`}>{c.suggestions.map((x) => <option key={x} value={x} />)}</datalist>}
      </>
    );
  };

  return (
    <div className="glass-card p-4 space-y-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h2 className="font-semibold text-slate-800">{titre}</h2>
        <div className="flex gap-2">
          {extra?.(lignes, maj)}
          {peutAjouter && <button type="button" className="glass-btn-secondary text-xs px-3 py-1.5" onClick={() => setOuvert((o) => !o)}>{ouvert ? "Fermer" : "Ajouter"}</button>}
        </div>
      </div>
      {aide && <p className="text-xs glass-muted">{aide}</p>}
      {ouvert && (
        <form onSubmit={enregistrer} className="grid gap-3 sm:grid-cols-2">
          {champs.map((c) => (
            <label key={c.key} className={`text-sm ${c.type === "textarea" ? "sm:col-span-2" : ""}`}>
              <span className="glass-label">{c.label}{c.requis ? " *" : ""}</span>
              {champ(c)}
            </label>
          ))}
          <div className="sm:col-span-2 flex items-center gap-3">
            <button type="submit" className="glass-btn-primary text-sm px-4 py-2">Enregistrer</button>
            {msg && <span className="text-sm text-red-600">{msg}</span>}
          </div>
        </form>
      )}
      <div className="overflow-x-auto">
        <table className="glass-table glass-card overflow-hidden">
          <thead><tr>{colonnes.map((c) => <th key={c.key}>{c.label}</th>)}{(peutSupprimer) && <th />}</tr></thead>
          <tbody>
            {lignes.map((l) => (
              <tr key={l.id} className="glass-table-row">
                {colonnes.map((c) => <td key={c.key}>{c.rendu ? c.rendu(l, maj) : l[c.key] ?? ""}</td>)}
                {peutSupprimer && <td><button className="text-xs text-red-600 hover:underline" onClick={() => supprimer(l.id)}>Supprimer</button></td>}
              </tr>
            ))}
            {lignes.length === 0 && <tr><td colSpan={colonnes.length + 1} className="text-center glass-muted py-3">Rien pour le moment.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
