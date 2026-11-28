import { useEffect, useMemo, useState } from "react";
import {
  fetchPostes,
  fetchCandidatures,
  updateCandidatureStatut,
  updateCandidatureNotes,
  getCvSignedUrl,
} from "@/lib/recrutement";

const STATUTS = [
  { value: "nouveau", label: "Nouveau" },
  { value: "contacte", label: "Contacté" },
  { value: "entretien", label: "Entretien" },
  { value: "refuse", label: "Refusé" },
  { value: "embauche", label: "Embauché" },
];

function formatDate(iso) {
  return new Date(iso).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" });
}

export default function GerantCandidatures() {
  const [candidatures, setCandidatures] = useState([]);
  const [postes, setPostes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filtrePoste, setFiltrePoste] = useState("toutes");
  const [filtreStatut, setFiltreStatut] = useState("");
  const [notesDraft, setNotesDraft] = useState({});
  const [cvLoadingId, setCvLoadingId] = useState(null);

  const load = async () => {
    setLoading(true);
    const [data, postesData] = await Promise.all([fetchCandidatures(), fetchPostes()]);
    setPostes(postesData);
    setCandidatures(data);
    setNotesDraft(Object.fromEntries(data.map((c) => [c.id, c.notes || ""])));
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const cartes = useMemo(() => {
    const compte = (fn) => candidatures.filter(fn);
    const liste = [
      {
        key: "toutes",
        titre: "Toutes les candidatures",
        sousTitre: "Tous les postes",
        items: candidatures,
      },
      ...postes.map((p) => ({
        key: p.id,
        titre: p.titre,
        sousTitre: `${p.type_contrat || ""}${p.lieu ? " - " + p.lieu : ""}${p.statut === "ouvert" ? "" : " (fermé)"}`,
        items: compte((c) => c.poste_id === p.id),
      })),
      {
        key: "spontanee",
        titre: "Candidatures spontanées",
        sousTitre: "Sans poste précis",
        items: compte((c) => !c.poste_id),
      },
    ];
    return liste;
  }, [candidatures, postes]);

  const filtered = candidatures.filter((c) => {
    if (filtrePoste === "spontanee" && c.poste_id) return false;
    if (filtrePoste !== "toutes" && filtrePoste !== "spontanee" && c.poste_id !== filtrePoste) return false;
    if (filtreStatut && c.statut !== filtreStatut) return false;
    return true;
  });

  const handleStatutChange = async (id, statut) => {
    await updateCandidatureStatut(id, statut);
    load();
  };

  const handleSaveNotes = async (id) => {
    await updateCandidatureNotes(id, notesDraft[id] || "");
  };

  const handleViewCv = async (candidature) => {
    if (!candidature.cv_path) return;
    setCvLoadingId(candidature.id);
    try {
      const url = await getCvSignedUrl(candidature.cv_path);
      window.open(url, "_blank", "noopener,noreferrer");
    } finally {
      setCvLoadingId(null);
    }
  };

  return (
    <div className="glass-page glass-page-inner space-y-4">
      <h1 className="glass-heading">Candidatures</h1>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {cartes.map((carte) => {
          const actif = filtrePoste === carte.key;
          const nouveaux = carte.items.filter((c) => c.statut === "nouveau").length;
          return (
            <button
              key={carte.key}
              type="button"
              onClick={() => setFiltrePoste(carte.key)}
              className={`glass-card p-4 text-left transition ${actif ? "ring-2 ring-amber-500" : "hover:ring-1 hover:ring-slate-300"}`}
            >
              <p className="font-semibold text-slate-800">{carte.titre}</p>
              <p className="text-xs glass-muted">{carte.sousTitre}</p>
              <p className="mt-2 text-sm text-slate-700">
                {carte.items.length} candidature{carte.items.length > 1 ? "s" : ""}
                {nouveaux > 0 && (
                  <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">
                    {nouveaux} nouvelle{nouveaux > 1 ? "s" : ""}
                  </span>
                )}
              </p>
            </button>
          );
        })}
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <select className="glass-input sm:w-48" value={filtreStatut} onChange={(e) => setFiltreStatut(e.target.value)}>
          <option value="">Tous les statuts</option>
          {STATUTS.map((s) => (
            <option key={s.value} value={s.value}>{s.label}</option>
          ))}
        </select>
      </div>

      <div className="space-y-3">
        {filtered.map((c) => (
          <div key={c.id} className="glass-card p-4 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-semibold text-slate-800">{c.nom}</p>
                <p className="text-sm glass-muted">
                  {c.telephone}{c.email ? ` · ${c.email}` : ""}
                </p>
                <button
                  type="button"
                  onClick={() => setFiltrePoste(c.poste_id || "spontanee")}
                  className="mt-1 inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700 hover:bg-amber-100 hover:text-amber-800"
                  title="Voir les candidatures de ce poste"
                >
                  Poste : {c.poste_id ? (c.postes?.titre || "Poste supprimé") : "Candidature spontanée"}
                </button>
                <p className="text-xs glass-muted">Reçue le {formatDate(c.created_at)}</p>
              </div>
              <select className="glass-input" value={c.statut} onChange={(e) => handleStatutChange(c.id, e.target.value)}>
                {STATUTS.map((s) => (
                  <option key={s.value} value={s.value}>{s.label}</option>
                ))}
              </select>
            </div>
            {c.message && <p className="text-sm italic glass-muted">« {c.message} »</p>}
            {c.cv_path && (
              <button
                onClick={() => handleViewCv(c)}
                disabled={cvLoadingId === c.id}
                className="glass-btn-secondary text-xs px-3 py-1.5 disabled:opacity-60"
              >
                {cvLoadingId === c.id ? "…" : "📎 Voir le CV"}
              </button>
            )}
            <div className="flex flex-col sm:flex-row gap-2">
              <textarea
                className="glass-input flex-1"
                rows={2}
                placeholder="Notes internes…"
                value={notesDraft[c.id] ?? ""}
                onChange={(e) => setNotesDraft((d) => ({ ...d, [c.id]: e.target.value }))}
              />
              <button onClick={() => handleSaveNotes(c.id)} className="glass-btn-primary text-xs px-3 py-1.5 self-start">
                Enregistrer
              </button>
            </div>
          </div>
        ))}
        {!loading && filtered.length === 0 && (
          <p className="text-center glass-muted py-4">Aucune candidature pour ces filtres.</p>
        )}
      </div>
    </div>
  );
}
