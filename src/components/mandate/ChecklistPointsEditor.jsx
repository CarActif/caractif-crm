import { useRef, useState } from "react";
import { ChevronDown, ChevronUp, Star, Loader2 } from "lucide-react";
import { CHECKLIST_STATUSES, CHECKLIST_STATUS_STYLE } from "../../lib/checklist";

/**
 * Rendu partagé de la checklist qualité (accordéon par catégorie).
 * Purement présentationnel : aucun appel Supabase ici, tout passe par les
 * callbacks fournis par le parent (mode "live" autosave ou mode "brouillon" local).
 */
export default function ChecklistPointsEditor({
  grouped,
  responsesByPoint,
  onStatusChange,
  onCommentBlur,
  onToggleHighlight,
  savingPointId = null,
}) {
  // Tout est refermé par défaut ; on peut aussi tout refermer (plus de réouverture automatique).
  const [openCategoryId, setOpenCategoryId] = useState(null);
  const headerRefs = useRef({});

  const toggleCategory = (id, isOpen) => {
    setOpenCategoryId(isOpen ? null : id);
    if (!isOpen) {
      // Après le rendu (l'ancienne section se referme), on remonte sur l'en-tête de celle qui s'ouvre.
      setTimeout(() => {
        headerRefs.current[id]?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 60);
    }
  };

  return (
    <div className="space-y-3">
      {grouped.map(({ category, points: catPoints }) => {
        const isOpen = openCategoryId === category.id;
        const verified = catPoints.filter(
          (p) => responsesByPoint[p.id]?.status != null,
        ).length;

        return (
          <div
            key={category.id}
            ref={(el) => { headerRefs.current[category.id] = el; }}
            style={{ scrollMarginTop: "1rem" }}
            className="rounded-xl border border-white/40 bg-white/30 overflow-hidden"
          >
            <button
              type="button"
              onClick={() => toggleCategory(category.id, isOpen)}
              className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left"
            >
              <span className="font-medium text-slate-900">{category.label}</span>
              <span className="flex items-center gap-3 text-xs glass-muted shrink-0">
                {verified}/{catPoints.length}
                {isOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              </span>
            </button>

            {isOpen && (
              <div className="px-4 pb-4 space-y-3">
                {catPoints.map((point) => {
                  const response = responsesByPoint[point.id];
                  const status = response?.status ?? null;
                  return (
                    <div
                      key={point.id}
                      className="rounded-lg border border-white/40 bg-white/40 p-3"
                    >
                      <div className="flex items-start justify-between gap-3 mb-2">
                        <div>
                          <p className="text-sm font-medium text-slate-900">{point.label}</p>
                          {point.method && (
                            <p className="text-xs glass-muted">{point.method}</p>
                          )}
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {savingPointId === point.id && (
                            <Loader2 className="h-3.5 w-3.5 animate-spin text-slate-400" />
                          )}
                          <button
                            type="button"
                            title="Mettre en avant dans le rapport"
                            onClick={() => onToggleHighlight(point.id)}
                            className={`p-1 rounded ${response?.highlighted ? "text-amber-500" : "text-slate-300 hover:text-slate-400"}`}
                          >
                            <Star
                              className="h-4 w-4"
                              fill={response?.highlighted ? "currentColor" : "none"}
                            />
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2 mb-2">
                        {CHECKLIST_STATUSES.map((s) => (
                          <button
                            key={s.value}
                            type="button"
                            onClick={() => onStatusChange(point.id, status === s.value ? null : s.value)}
                            className={`text-xs rounded-full px-3 py-1 border transition-colors ${
                              status === s.value
                                ? CHECKLIST_STATUS_STYLE[s.value]
                                : "bg-white/30 border-white/30 text-slate-500 hover:bg-white/50"
                            }`}
                          >
                            {s.label}
                          </button>
                        ))}
                      </div>

                      <textarea
                        className="glass-input text-xs min-h-[2.5rem]"
                        placeholder="Commentaire (optionnel)"
                        defaultValue={response?.comment ?? ""}
                        onBlur={(e) => {
                          const value = e.target.value;
                          if (value !== (response?.comment ?? "")) {
                            onCommentBlur(point.id, value || null);
                          }
                        }}
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
