import { useEffect, useState } from "react";
import Swal from "sweetalert2";
import { supabase } from "@/supabaseClient";
import { fetchAllDemandes, reassignDemande, releaseDemande, deleteDemande } from "@/lib/leads";

const STATUT_LABELS = {
  nouvelle: "Nouvelle",
  attribuee: "Attribuée",
  traitee: "Traitée",
  abandonnee: "Abandonnée",
};

function formatDate(iso) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" });
}

export default function GerantLeads() {
  const [demandes, setDemandes] = useState([]);
  const [commerciaux, setCommerciaux] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);

  const load = async () => {
    setLoading(true);
    const [demandesData, agentsRes] = await Promise.all([
      fetchAllDemandes(),
      supabase.from("agents").select("id, prenom, nom").eq("actif", true),
    ]);
    setDemandes(demandesData);
    setCommerciaux(agentsRes.data ?? []);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const handleReassign = async (leadId, agentId) => {
    if (!agentId) return;
    setBusyId(leadId);
    try {
      await reassignDemande(leadId, agentId);
      await load();
    } finally {
      setBusyId(null);
    }
  };

  const handleRelease = async (leadId) => {
    setBusyId(leadId);
    try {
      await releaseDemande(leadId);
      await load();
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (demande) => {
    const result = await Swal.fire({
      icon: "warning",
      title: "Supprimer cette demande ?",
      html: `<strong>${demande.prenom} ${demande.nom}</strong> — ${demande.telephone}<br/>Cette action est définitive, notamment utile pour les demandes néfastes (spam, canular).`,
      showCancelButton: true,
      confirmButtonText: "Supprimer définitivement",
      cancelButtonText: "Annuler",
      confirmButtonColor: "#dc2626",
    });
    if (!result.isConfirmed) return;

    setBusyId(demande.id);
    try {
      await deleteDemande(demande.id);
      await load();
    } catch (err) {
      console.error("Suppression demande échouée:", err);
      Swal.fire({
        icon: "error",
        title: "Suppression impossible",
        text: err?.message || "Erreur inconnue.",
      });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="glass-page glass-page-inner space-y-4">
      <h1 className="glass-heading">Demandes du site — vue gérant</h1>
      <p className="text-sm glass-muted">
        Toutes les demandes, attribuées ou non. Vous pouvez réattribuer un lead à un autre commercial ou le
        libérer pour qu'il revienne dans la liste commune.
      </p>

      <table className="glass-table glass-card overflow-hidden hidden md:table">
        <thead>
          <tr>
            <th>Nom</th>
            <th>Téléphone</th>
            <th>Email</th>
            <th>Secteur</th>
            <th>Statut</th>
            <th>Commercial</th>
            <th>Reçue le</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {demandes.map((d) => (
            <tr key={d.id} className="glass-table-row">
              <td>{d.prenom} {d.nom}</td>
              <td>{d.telephone}</td>
              <td>{d.email}</td>
              <td>{d.code_postal || d.departement || "—"}</td>
              <td>{STATUT_LABELS[d.statut] ?? d.statut}</td>
              <td>{d.agents ? `${d.agents.prenom} ${d.agents.nom}` : "—"}</td>
              <td>{formatDate(d.created_at)}</td>
              <td className="flex flex-wrap gap-1.5 py-1">
                <select
                  className="glass-input text-xs py-1"
                  disabled={busyId === d.id}
                  value=""
                  onChange={(e) => handleReassign(d.id, e.target.value)}
                >
                  <option value="">Réattribuer à…</option>
                  {commerciaux
                    .filter((a) => a.id !== d.commercial_id)
                    .map((a) => (
                      <option key={a.id} value={a.id}>{a.prenom} {a.nom}</option>
                    ))}
                </select>
                {d.commercial_id && (
                  <button
                    onClick={() => handleRelease(d.id)}
                    disabled={busyId === d.id}
                    className="glass-btn-secondary text-xs px-2 py-1 disabled:opacity-60"
                  >
                    Libérer
                  </button>
                )}
                <button
                  onClick={() => handleDelete(d)}
                  disabled={busyId === d.id}
                  className="glass-btn-danger text-xs px-2 py-1 disabled:opacity-60"
                  title="Supprimer définitivement (ex : demande néfaste/spam)"
                >
                  Supprimer
                </button>
              </td>
            </tr>
          ))}
          {!loading && demandes.length === 0 && (
            <tr><td colSpan={8} className="text-center glass-muted py-4">Aucune demande pour le moment.</td></tr>
          )}
        </tbody>
      </table>
      <div className="md:hidden space-y-3">
        {demandes.map((d) => (
          <div key={d.id} className="glass-card p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <p className="font-semibold text-slate-800 break-words min-w-0">{d.prenom} {d.nom}</p>
              <span className="text-xs glass-muted whitespace-nowrap">{formatDate(d.created_at)}</span>
            </div>
            <div className="text-sm space-y-1.5">
              <a href={`tel:${d.telephone}`} className="block text-blue-700 font-medium">📞 {d.telephone}</a>
              <a href={`mailto:${d.email}`} className="block text-blue-700 break-all">✉️ {d.email}</a>
              <p className="glass-muted">📍 {d.code_postal || d.departement || "—"}</p>
              <p className="glass-muted">
                {STATUT_LABELS[d.statut] ?? d.statut} · {d.agents ? `${d.agents.prenom} ${d.agents.nom}` : "Non attribuée"}
              </p>
            </div>
            <select
              className="glass-input w-full"
              disabled={busyId === d.id}
              value=""
              onChange={(e) => handleReassign(d.id, e.target.value)}
            >
              <option value="">Réattribuer à…</option>
              {commerciaux
                .filter((a) => a.id !== d.commercial_id)
                .map((a) => (
                  <option key={a.id} value={a.id}>{a.prenom} {a.nom}</option>
                ))}
            </select>
            <div className="flex gap-2">
              {d.commercial_id && (
                <button
                  onClick={() => handleRelease(d.id)}
                  disabled={busyId === d.id}
                  className="glass-btn-secondary flex-1 py-2.5 text-sm disabled:opacity-60"
                >
                  Libérer
                </button>
              )}
              <button
                onClick={() => handleDelete(d)}
                disabled={busyId === d.id}
                className="glass-btn-danger flex-1 py-2.5 text-sm disabled:opacity-60"
              >
                Supprimer
              </button>
            </div>
          </div>
        ))}
        {!loading && demandes.length === 0 && (
          <p className="text-center glass-muted py-4">Aucune demande pour le moment.</p>
        )}
      </div>
    </div>
  );
}
