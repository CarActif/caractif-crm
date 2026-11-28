/**
 * Tableau détail tranches progressives — commission commerciale (brut, salarié).
 */
import {
  LABEL_COMMISSION_COMMERCIALE,
  LABEL_COMMISSION_COMMERCIALE_TOTAL,
  LABEL_COLONNE_COMMISSION_BRUT,
} from "../../lib/commissionLabels";

export default function CommissionCommercialeDetail({
  baseHt = 0,
  total = 0,
  breakdown = [],
}) {
  if (!breakdown.length && baseHt <= 0) return null;

  return (
    <div className="mt-4 rounded-xl overflow-hidden glass-card border-white/20">
      <div className="glass-commission-panel px-3 py-2 text-sm font-semibold">
        {LABEL_COMMISSION_COMMERCIALE} (tranches progressives) — Base HT :{" "}
        <span className="text-commission">{Number(baseHt).toLocaleString("fr-FR")} €</span>
      </div>
      <table className="glass-table min-w-full text-xs">
        <thead>
          <tr>
            <th>Tranche (base HT)</th>
            <th className="text-right">Montant dans la tranche</th>
            <th className="text-right">Taux</th>
            <th className="text-right">{LABEL_COLONNE_COMMISSION_BRUT}</th>
          </tr>
        </thead>
        <tbody>
          {breakdown.map((t, i) => (
            <tr key={i} className="glass-table-row">
              <td>{t.label}</td>
              <td className="text-right">
                {t.base.toLocaleString("fr-FR")} €
              </td>
              <td className="text-right">
                {Math.round(t.rate * 100)} %
              </td>
              <td className="text-right font-medium text-commission">
                {t.montant.toLocaleString("fr-FR")} €
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="border-t border-emerald-200 font-semibold glass-commission-panel">
            <td className="px-2 py-2" colSpan={3}>
              {LABEL_COMMISSION_COMMERCIALE_TOTAL}
            </td>
            <td className="px-2 py-2 text-right text-commission-glow">
              {Number(total).toLocaleString("fr-FR")} € brut
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
