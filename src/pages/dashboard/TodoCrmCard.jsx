import { useState } from "react";
import { Link } from "react-router-dom";

const isoJour = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const dateCourte = (iso) => new Date(iso + "T12:00:00").toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" });

/** Tâches du jour : suggestions automatiques du CRM + tâches perso avec échéance. */
export default function TodoCrmCard({ todos = [], suggestions = [], onAdd, onToggle, onDelete, onEdit, loading = false }) {
  const [texte, setTexte] = useState("");
  const [echeance, setEcheance] = useState("");
  const [edit, setEdit] = useState(null);
  const [editTexte, setEditTexte] = useState("");
  const [voirFaites, setVoirFaites] = useState(false);
  const aujourdhui = isoJour(new Date());

  const ajouter = (e) => {
    e.preventDefault();
    if (!texte.trim()) return;
    onAdd?.(texte.trim(), echeance || null);
    setTexte(""); setEcheance("");
  };
  const raccourci = (n) => { const d = new Date(); d.setDate(d.getDate() + n); setEcheance(isoJour(d)); };

  const actives = todos.filter((t) => !t.done);
  const faites = todos.filter((t) => t.done);
  const groupes = [
    { k: "retard", titre: "En retard", cls: "text-rose-600", rows: actives.filter((t) => t.echeance && t.echeance < aujourdhui) },
    { k: "jour", titre: "Aujourd'hui", cls: "text-emerald-700", rows: actives.filter((t) => t.echeance === aujourdhui) },
    { k: "plus", titre: "À venir", cls: "text-slate-600", rows: actives.filter((t) => t.echeance && t.echeance > aujourdhui) },
    { k: "sans", titre: "Sans date", cls: "text-slate-600", rows: actives.filter((t) => !t.echeance) },
  ].filter((g) => g.rows.length);

  const Ligne = ({ t }) => (
    <li className="flex items-center gap-3 py-2 group">
      <input type="checkbox" checked={!!t.done} onChange={() => onToggle?.(t.id, t.done)} className="w-4 h-4 accent-emerald-600 shrink-0" aria-label="Terminée" />
      {edit === t.id ? (
        <form className="flex-1 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (editTexte.trim()) onEdit?.(t.id, editTexte.trim()); setEdit(null); }}>
          <input autoFocus value={editTexte} onChange={(e) => setEditTexte(e.target.value)} onBlur={() => setEdit(null)} className="glass-input flex-1 text-sm py-1" />
        </form>
      ) : (
        <button type="button" onClick={() => { setEdit(t.id); setEditTexte(t.text); }} className={`flex-1 text-left text-sm ${t.done ? "line-through glass-muted" : "text-slate-800"}`}>
          {t.text}
          {t.echeance && !t.done && t.echeance !== aujourdhui && <span className="ml-2 text-xs glass-muted">{dateCourte(t.echeance)}</span>}
        </button>
      )}
      <button type="button" onClick={() => onDelete?.(t.id)} className="text-slate-400 hover:text-rose-600 text-sm opacity-0 group-hover:opacity-100 focus:opacity-100" aria-label="Supprimer">✕</button>
    </li>
  );

  return (
    <div className="glass-card p-5 space-y-4">
      <div className="flex items-baseline justify-between">
        <h3 className="font-semibold text-lg text-slate-800">À faire</h3>
        <span className="text-xs glass-muted">{actives.length + suggestions.length} en cours</span>
      </div>

      {suggestions.length > 0 && (
        <div className="rounded-xl bg-blue-50/70 p-3 space-y-1.5">
          <div className="text-xs font-semibold uppercase tracking-wide text-blue-700">Suggéré par le CRM</div>
          {suggestions.map((s) => (
            <Link key={s.key} to={s.to} className="flex items-center justify-between gap-2 text-sm text-slate-800 hover:text-blue-700">
              <span>{s.texte}</span><span aria-hidden>→</span>
            </Link>
          ))}
        </div>
      )}

      <form onSubmit={ajouter} className="space-y-2">
        <div className="flex gap-2">
          <input value={texte} onChange={(e) => setTexte(e.target.value)} placeholder="Nouvelle tâche…" className="glass-input flex-1 text-sm" />
          <button type="submit" className="glass-btn-primary shrink-0 text-sm">Ajouter</button>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="glass-muted">Pour :</span>
          {[["Aujourd'hui", 0], ["Demain", 1], ["Dans 1 semaine", 7]].map(([l, n]) => (
            <button key={l} type="button" onClick={() => raccourci(n)} className="px-2 py-1 rounded-full bg-white/70 hover:bg-white">{l}</button>
          ))}
          <input type="date" value={echeance} onChange={(e) => setEcheance(e.target.value)} className="glass-input py-0.5 text-xs w-auto" />
        </div>
      </form>

      {loading ? <p className="text-sm glass-muted">Chargement…</p> : (
        <div className="max-h-80 overflow-auto space-y-3">
          {groupes.length === 0 && suggestions.length === 0 && <p className="text-sm glass-muted">Rien à faire pour l'instant. Profite-en 🙂</p>}
          {groupes.map((g) => (
            <div key={g.k}>
              <div className={`text-xs font-semibold uppercase tracking-wide ${g.cls}`}>{g.titre} · {g.rows.length}</div>
              <ul className="divide-y divide-white/40">{g.rows.map((t) => <Ligne key={t.id} t={t} />)}</ul>
            </div>
          ))}
          {faites.length > 0 && (
            <div>
              <button type="button" onClick={() => setVoirFaites(!voirFaites)} className="text-xs text-blue-600 hover:underline">
                {voirFaites ? "Masquer" : "Voir"} les {faites.length} terminée{faites.length > 1 ? "s" : ""}
              </button>
              {voirFaites && <ul className="divide-y divide-white/40">{faites.map((t) => <Ligne key={t.id} t={t} />)}</ul>}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
