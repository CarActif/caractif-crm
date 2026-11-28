/** Checklist qualité véhicule — statuts, libellés et calcul de progression. */

export type ChecklistStatus = "ok" | "a_signaler" | "defaut_majeur" | "na";

export type ChecklistCategory = {
  id: string;
  code: string;
  label: string;
  display_order: number;
};

export type ChecklistPoint = {
  id: string;
  category_id: string;
  display_order: number;
  label: string;
  method: string | null;
  is_active: boolean;
};

export type ChecklistResponse = {
  id?: string;
  mandat_id: string;
  point_id: string;
  status: ChecklistStatus | null;
  comment: string | null;
  highlighted: boolean;
  checked_by?: string | null;
  checked_at?: string | null;
  updated_at?: string;
};

export const CHECKLIST_STATUSES: { value: ChecklistStatus; label: string }[] = [
  { value: "ok", label: "OK" },
  { value: "a_signaler", label: "À signaler" },
  { value: "defaut_majeur", label: "Défaut majeur" },
  { value: "na", label: "N/A" },
];

export const CHECKLIST_STATUS_LABEL: Record<ChecklistStatus, string> = {
  ok: "OK",
  a_signaler: "À signaler",
  defaut_majeur: "Défaut majeur",
  na: "N/A",
};

export const CHECKLIST_STATUS_STYLE: Record<ChecklistStatus, string> = {
  ok: "bg-emerald-50/80 border-emerald-300/60 text-emerald-800",
  a_signaler: "bg-amber-50/80 border-amber-300/60 text-amber-800",
  defaut_majeur: "bg-red-50/80 border-red-300/60 text-red-800",
  na: "bg-slate-100/80 border-slate-300/60 text-slate-600",
};

export function computeChecklistProgress(
  totalPoints: number,
  responses: ChecklistResponse[],
) {
  const verified = responses.filter((r) => r.status != null).length;
  const percent = totalPoints > 0 ? Math.round((verified / totalPoints) * 100) : 0;
  return { verified, total: totalPoints, percent };
}

/**
 * Persiste en base les réponses saisies en mode "brouillon" (avant que le mandat
 * n'existe), une fois celui-ci créé. Les points jamais touchés (aucun statut,
 * commentaire ou mise en avant) sont ignorés : rien n'est obligatoire.
 */
export async function saveChecklistResponses(
  supabase: any,
  mandatId: string,
  responses: Record<string, { status: ChecklistStatus | null; comment: string | null; highlighted: boolean }>,
  userId: string | null,
) {
  const rows = Object.entries(responses)
    .filter(([, r]) => r.status || r.comment || r.highlighted)
    .map(([pointId, r]) => ({
      mandat_id: mandatId,
      point_id: pointId,
      status: r.status,
      comment: r.comment,
      highlighted: r.highlighted,
      checked_by: userId,
      checked_at: r.status ? new Date().toISOString() : null,
    }));

  if (rows.length === 0) return { error: null };

  return supabase
    .from("mandat_checklist_responses")
    .upsert(rows, { onConflict: "mandat_id,point_id" });
}

export function groupPointsByCategory(
  categories: ChecklistCategory[],
  points: ChecklistPoint[],
) {
  return [...categories]
    .sort((a, b) => a.display_order - b.display_order)
    .map((category) => ({
      category,
      points: points
        .filter((p) => p.category_id === category.id)
        .sort((a, b) => a.display_order - b.display_order),
    }));
}
