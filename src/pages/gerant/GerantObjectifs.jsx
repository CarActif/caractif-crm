import { useEffect, useState } from "react";
import { fetchObjectifs, createObjectif, deleteObjectif } from "@/lib/gerant/objectifs";
import { toLocalISODate } from "@/lib/gerant/dateIso";
import { formatEuro } from "@/utils/formatEuro";

const STATUTS = [
  { value: "", label: "Objectif global équipe" },
  { value: "VDI", label: "VDI" },
  { value: "CDI_essai", label: "CDI période d'essai" },
  { value: "CDI_confirme", label: "CDI confirmé" },
];

function todayISO() {
  return toLocalISODate(new Date());
}

export default function GerantObjectifs() {
  const [objectifs, setObjectifs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ statut_contrat: "", ca_cible: "", ventes_cible: "", date_effet: todayISO() });
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    setObjectifs(await fetchObjectifs());
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    await createObjectif({
      statut_contrat: form.statut_contrat || null,
      ca_cible: form.ca_cible ? Number(form.ca_cible) : null,
      ventes_cible: form.ventes_cible ? Number(form.ventes_cible) : null,
      date_effet: form.date_effet,
    });
    setForm({ statut_contrat: "", ca_cible: "", ventes_cible: "", date_effet: todayISO() });
    setSaving(false);
    load();
  };

  const remove = async (id) => {
    await deleteObjectif(id);
    load();
  };

  const label = (v) => STATUTS.find((s) => s.value === (v ?? ""))?.label ?? v;

  return (
    <div className="glass-page glass-page-inner space-y-4">
      <h1 className="glass-heading">Objectifs de vente</h1>
      <p className="text-sm glass-muted">
        Un nouvel objectif prend effet à sa date d'effet — il ne modifie jamais la
        progression déjà affichée pour les périodes passées.
      </p>

      <form onSubmit={handleSubmit} className="glass-card p-4 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end">
        <div className="flex flex-col gap-1 sm:col-span-2">
          <label className="glass-label">Portée</label>
          <select
            className="glass-input"
            value={form.statut_contrat}
            onChange={(e) => setForm((f) => ({ ...f, statut_contrat: e.target.value }))}
          >
            {STATUTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label className="glass-label">CA cible (€)</label>
          <input type="number" className="glass-input" value={form.ca_cible}
            onChange={(e) => setForm((f) => ({ ...f, ca_cible: e.target.value }))} />
        </div>
        <div className="flex flex-col gap-1">
          <label className="glass-label">Ventes cible</label>
          <input type="number" className="glass-input" value={form.ventes_cible}
            onChange={(e) => setForm((f) => ({ ...f, ventes_cible: e.target.value }))} />
        </div>
        <div className="flex flex-col gap-1">
          <label className="glass-label">Date d'effet</label>
          <input type="date" className="glass-input" value={form.date_effet}
            onChange={(e) => setForm((f) => ({ ...f, date_effet: e.target.value }))} required />
        </div>
        <button type="submit" disabled={saving} className="glass-btn-primary sm:col-span-5 py-2.5 disabled:opacity-60">
          {saving ? "Enregistrement…" : "Ajouter cet objectif"}
        </button>
      </form>

      <div className="glass-card p-4 space-y-3">
        <h2 className="font-semibold text-lg text-slate-800">Historique</h2>
        <table className="glass-table glass-card overflow-hidden">
          <thead><tr><th>Portée</th><th>CA cible</th><th>Ventes cible</th><th>Date d'effet</th><th /></tr></thead>
          <tbody>
            {objectifs.map((o) => (
              <tr key={o.id} className="glass-table-row">
                <td>{label(o.statut_contrat)}</td>
                <td>{o.ca_cible ? formatEuro(o.ca_cible) : "—"}</td>
                <td>{o.ventes_cible ?? "—"}</td>
                <td>{o.date_effet}</td>
                <td>
                  <button onClick={() => remove(o.id)} className="glass-btn-danger text-xs px-2 py-1">
                    Supprimer
                  </button>
                </td>
              </tr>
            ))}
            {!loading && objectifs.length === 0 && (
              <tr><td colSpan={5} className="text-center glass-muted py-4">Aucun objectif défini.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {loading && <p className="text-sm glass-muted">Chargement…</p>}
    </div>
  );
}
