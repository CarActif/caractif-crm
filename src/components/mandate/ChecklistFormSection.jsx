import { useEffect, useMemo, useState } from "react";
import { supabase } from "../../supabaseClient";
import { computeChecklistProgress, groupPointsByCategory } from "../../lib/checklist";
import ChecklistPointsEditor from "./ChecklistPointsEditor";

/**
 * Checklist qualité en mode "brouillon" : utilisée quand le mandat n'existe pas
 * encore (création). Rien n'est envoyé à Supabase ici — tout reste en mémoire
 * (`responses`, contrôlé par le parent) et n'est jamais requis pour soumettre le
 * formulaire. Le parent envoie ces réponses en base une fois le mandat créé.
 */
export default function ChecklistFormSection({ responses, onChange }) {
  const [categories, setCategories] = useState([]);
  const [points, setPoints] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      const [{ data: cats }, { data: pts }] = await Promise.all([
        supabase
          .from("checklist_categories")
          .select("id, code, label, display_order")
          .order("display_order"),
        supabase
          .from("checklist_points")
          .select("id, category_id, display_order, label, method, is_active")
          .eq("is_active", true)
          .order("display_order"),
      ]);

      if (cancelled) return;
      setCategories(cats ?? []);
      setPoints(pts ?? []);
      setLoading(false);
    };

    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const grouped = useMemo(
    () => groupPointsByCategory(categories, points),
    [categories, points],
  );

  const progress = useMemo(
    () => computeChecklistProgress(points.length, Object.values(responses)),
    [points, responses],
  );

  const patchResponse = (pointId, patch) => {
    const previous = responses[pointId] ?? { status: null, comment: null, highlighted: false };
    onChange({ ...responses, [pointId]: { ...previous, ...patch } });
  };

  if (loading) {
    return <p className="text-sm glass-muted">Chargement de la checklist qualité…</p>;
  }

  if (points.length === 0) {
    return (
      <p className="text-sm glass-muted">
        Aucun point de contrôle configuré. Exécutez le script de seed Supabase
        (supabase/checklist_seed.sql).
      </p>
    );
  }

  return (
    <div>
      <p className="text-xs glass-muted mb-4">
        Vérifiez chaque point visuellement et ne renseignez que ceux qui présentent un défaut
        ou nécessitent une attention particulière — inutile de cocher les points normaux.
        Optionnelle, sans impact sur l'enregistrement du mandat ; vous pourrez compléter ou
        modifier la checklist plus tard depuis la fiche du véhicule.
      </p>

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
        responsesByPoint={responses}
        onStatusChange={(pointId, status) => patchResponse(pointId, { status })}
        onCommentBlur={(pointId, comment) => patchResponse(pointId, { comment })}
        onToggleHighlight={(pointId) =>
          patchResponse(pointId, { highlighted: !responses[pointId]?.highlighted })
        }
      />
    </div>
  );
}
