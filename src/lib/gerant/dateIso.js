/**
 * Date -> "YYYY-MM-DD" à partir des composants LOCAUX. Ne jamais utiliser
 * `date.toISOString().slice(0, 10)` pour une date "calendrier" : ça convertit
 * en UTC et décale d'un jour dans tout fuseau ≠ UTC+0 (constaté en
 * Europe/Paris : le 1er du mois devenait le 30/31 du mois précédent une
 * fois envoyé à Supabase, faussant tous les filtres par période).
 */
export function toLocalISODate(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
