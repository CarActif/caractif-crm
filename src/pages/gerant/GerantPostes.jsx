import { useEffect, useState } from "react";
import { fetchPostes, createPoste, togglePosteStatut, deletePoste } from "@/lib/recrutement";

const initialForm = { titre: "", description: "", type_contrat: "CDI", lieu: "" };

function formatDate(iso) {
  return new Date(iso).toLocaleDateString("fr-FR", { dateStyle: "medium" });
}

export default function GerantPostes() {
  const [postes, setPostes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(initialForm);
  const [saving, setSaving] = useState(false);

  const [loadError, setLoadError] = useState(null);

  const load = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      setPostes(await fetchPostes());
    } catch (e) {
      setLoadError(e.message || "Erreur de chargement");
    }
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await createPoste(form);
      setForm(initialForm);
      await load();
    } catch (e) {
      alert("Impossible de publier ce poste : " + (e.message || "erreur inconnue"));
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (poste) => {
    try {
      await togglePosteStatut(poste.id, poste.statut);
      load();
    } catch (e) {
      alert("Échec de la mise à jour du statut : " + (e.message || "erreur inconnue"));
    }
  };

  const handleDelete = async (id) => {
    try {
      await deletePoste(id);
      load();
    } catch (e) {
      alert("Échec de la suppression : " + (e.message || "erreur inconnue"));
    }
  };

  return (
    <div className="glass-page glass-page-inner space-y-4">
      <h1 className="glass-heading">Postes à pourvoir</h1>
      <p className="text-sm glass-muted">
        Les postes au statut « ouvert » apparaissent sur la page Recrutement du site public.
      </p>

      {loadError && (
        <div className="glass-card p-4 border border-red-200/60 bg-red-50/40 text-sm text-red-800">
          {loadError}
        </div>
      )}

      <form onSubmit={handleSubmit} className="glass-card p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="flex flex-col gap-1">
          <label className="glass-label">Titre</label>
          <input
            className="glass-input"
            value={form.titre}
            onChange={(e) => setForm((f) => ({ ...f, titre: e.target.value }))}
            required
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className="glass-label">Type de contrat</label>
          <select
            className="glass-input"
            value={form.type_contrat}
            onChange={(e) => setForm((f) => ({ ...f, type_contrat: e.target.value }))}
          >
            <option value="CDI">CDI</option>
            <option value="CDD">CDD</option>
            <option value="VDI">VDI</option>
            <option value="Alternance">Alternance</option>
            <option value="Stage">Stage</option>
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label className="glass-label">Lieu</label>
          <input
            className="glass-input"
            value={form.lieu}
            onChange={(e) => setForm((f) => ({ ...f, lieu: e.target.value }))}
            required
          />
        </div>
        <div className="flex flex-col gap-1 sm:col-span-2">
          <label className="glass-label">Description</label>
          <textarea
            className="glass-input"
            rows={4}
            value={form.description}
            onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            required
          />
        </div>
        <button type="submit" disabled={saving} className="glass-btn-primary sm:col-span-2 py-2.5 disabled:opacity-60">
          {saving ? "Publication…" : "Publier ce poste"}
        </button>
      </form>

      <div className="space-y-3">
        {postes.map((poste) => (
          <div key={poste.id} className="glass-card p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="font-semibold text-slate-800">{poste.titre}</p>
                <p className="text-sm glass-muted">{poste.type_contrat} · {poste.lieu} · publié le {formatDate(poste.created_at)}</p>
                <p className={`text-xs font-medium mt-1 ${poste.statut === "ouvert" ? "text-emerald-600" : "text-slate-500"}`}>
                  {poste.statut === "ouvert" ? "● Ouvert" : "○ Fermé"}
                </p>
              </div>
              <div className="flex gap-2">
                <button onClick={() => handleToggle(poste)} className="glass-btn-secondary text-xs px-3 py-1.5">
                  {poste.statut === "ouvert" ? "Fermer" : "Rouvrir"}
                </button>
                <button onClick={() => handleDelete(poste.id)} className="glass-btn-danger text-xs px-3 py-1.5">
                  Supprimer
                </button>
              </div>
            </div>
          </div>
        ))}
        {!loading && postes.length === 0 && (
          <p className="text-center glass-muted py-4">Aucun poste créé pour le moment.</p>
        )}
      </div>
    </div>
  );
}
