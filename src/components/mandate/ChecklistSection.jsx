import { useEffect, useMemo, useState } from "react";
import { FileDown } from "lucide-react";
import { supabase } from "../../supabaseClient";
import { computeChecklistProgress, groupPointsByCategory } from "../../lib/checklist";
import { generateChecklistReportPdf } from "../../utils/generateChecklistReportPdf";
import ChecklistPointsEditor from "./ChecklistPointsEditor";

/**
 * Checklist qualité en mode "live" : le mandat existe déjà (fiche véhicule / édition),
 * chaque saisie est enregistrée immédiatement (upsert) — rien ici n'est obligatoire
 * pour valider le mandat, c'est une section indépendante.
 */
export default function ChecklistSection({ mandatId, vehicle }) {
  const [categories, setCategories] = useState([]);
  const [points, setPoints] = useState([]);
  const [responsesByPoint, setResponsesByPoint] = useState({});
  const [loading, setLoading] = useState(true);
  const [savingPointId, setSavingPointId] = useState(null);
  const [userId, setUserId] = useState(null);

  useEffect(() => {
    if (!mandatId) return;
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      const [{ data: cats }, { data: pts }, { data: resp }, { data: { session } }] =
        await Promise.all([
          supabase
            .from("checklist_categories")
            .select("id, code, label, display_order")
            .order("display_order"),
          supabase
            .from("checklist_points")
            .select("id, category_id, display_order, label, method, is_active")
            .eq("is_active", true)
            .order("display_order"),
          supabase
            .from("mandat_checklist_responses")
            .select("id, mandat_id, point_id, status, comment, highlighted, updated_at")
            .eq("mandat_id", mandatId),
          supabase.auth.getSession(),
        ]);

      if (cancelled) return;

      setCategories(cats ?? []);
      setPoints(pts ?? []);
      setUserId(session?.user?.id ?? null);

      const byPoint = {};
      (resp ?? []).forEach((r) => {
        byPoint[r.point_id] = r;
      });
      setResponsesByPoint(byPoint);
      setLoading(false);
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [mandatId]);

  const grouped = useMemo(
    () => groupPointsByCategory(categories, points),
    [categories, points],
  );

  const progress = useMemo(
    () => computeChecklistProgress(points.length, Object.values(responsesByPoint)),
    [points, responsesByPoint],
  );

  const saveResponse = async (pointId, patch) => {
    const previous = responsesByPoint[pointId] ?? {
      mandat_id: mandatId,
      point_id: pointId,
      status: null,
      comment: null,
      highlighted: false,
    };
    const next = { ...previous, ...patch };
    setResponsesByPoint((prev) => ({ ...prev, [pointId]: next }));
    setSavingPointId(pointId);

    const { data, error } = await supabase
      .from("mandat_checklist_responses")
      .upsert(
        {
          mandat_id: mandatId,
          point_id: pointId,
          status: next.status,
          comment: next.comment,
          highlighted: next.highlighted,
          checked_by: userId,
          checked_at: next.status ? new Date().toISOString() : null,
        },
        { onConflict: "mandat_id,point_id" },
      )
      .select()
      .single();

    setSavingPointId(null);

    if (!error && data) {
      setResponsesByPoint((prev) => ({ ...prev, [pointId]: data }));
    } else if (error) {
      console.error("Erreur checklist :", error.message);
    }
  };

  // Agent qui a réalisé le contrôle : celui qui a saisi le plus de points, sinon l'agent du mandat, sinon l'utilisateur connecté.
  const trouverAgent = async () => {
    const compte = {};
    Object.values(responsesByPoint).forEach((r) => {
      if (r?.checked_by) compte[r.checked_by] = (compte[r.checked_by] || 0) + 1;
    });
    const uid = Object.entries(compte).sort((a, b) => b[1] - a[1])[0]?.[0] ?? userId;
    if (uid) {
      const { data } = await supabase.from("agents").select("prenom, nom, telephone").eq("user_id", uid).maybeSingle();
      if (data) return data;
    }
    const { data: m } = await supabase.from("mandats").select("agents:agent_id (prenom, nom, telephone)").eq("id", mandatId).maybeSingle();
    return m?.agents ?? null;
  };

  const handleExportPdf = async () => {
    const agent = await trouverAgent();
    generateChecklistReportPdf({
      vehicle,
      grouped,
      responsesByPoint,
      progress,
      agent,
    });
  };

  if (loading) {
    return (
      <section className="glass-card p-6 mb-6">
        <p className="text-sm glass-muted">Chargement de la checklist qualité…</p>
      </section>
    );
  }

  if (points.length === 0) {
    return (
      <section className="glass-card p-6 mb-6">
        <h3 className="text-lg font-semibold mb-2">Checklist qualité</h3>
        <p className="text-sm glass-muted">
          Aucun point de contrôle configuré. Exécutez le script de seed Supabase
          (supabase/checklist_seed.sql).
        </p>
      </section>
    );
  }

  return (
    <section className="glass-card p-6 mb-6">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h3 className="text-lg font-semibold text-slate-900">Checklist qualité 234 points</h3>
          <p className="text-xs glass-muted">
            Vérifiez chaque point visuellement et ne renseignez que ceux à signaler ou en défaut —
            optionnelle, sans impact sur le mandat.
          </p>
        </div>
        <button type="button" onClick={handleExportPdf} className="glass-btn-secondary text-sm">
          <FileDown className="h-4 w-4" />
          Exporter le rapport PDF
        </button>
      </div>

      <div className="mb-6">
        <div className="flex items-center justify-between text-sm mb-1">
          <span className="font-medium text-slate-800">
            {progress.verified}/{progress.total} points vérifiés
          </span>
          <span className="glass-muted">{progress.percent}%</span>
        </div>
        <div className="h-2 rounded-full bg-white/40 border border-white/30 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-blue-500 to-indigo-600 transition-all duration-300"
            style={{ width: `${progress.percent}%` }}
          />
        </div>
      </div>

      <ChecklistPointsEditor
        grouped={grouped}
        responsesByPoint={responsesByPoint}
        savingPointId={savingPointId}
        onStatusChange={(pointId, status) => saveResponse(pointId, { status })}
        onCommentBlur={(pointId, comment) => saveResponse(pointId, { comment })}
        onToggleHighlight={(pointId) =>
          saveResponse(pointId, { highlighted: !responsesByPoint[pointId]?.highlighted })
        }
      />
    </section>
  );
}
