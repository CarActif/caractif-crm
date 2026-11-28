import {
  getCommissionRecommandeeTtc,
  parseCommissionSaisieTtc,
  calculerPaieCommercialeDepuisSaisieTtc,
  calculerMargeTtc,
  commissionDiffereDuBareme,
  TVA_RATE,
} from "../../lib/commission";

/**
 * Saisies TTC — barème client et base HT (détail tranches → page Facturation).
 */
export default function CommissionPrixBlock({ form, onChange }) {
  const prixNetTtc = Number(form.prix_net_vendeur) || 0;
  const commissionSaisieTtc = parseCommissionSaisieTtc(form.commission_ttc);
  const prixAfficheTtc = Number(form.prix_affiche) || 0;

  const margeTtc = calculerMargeTtc(prixAfficheTtc, prixNetTtc);
  const recommandeeTtc = getCommissionRecommandeeTtc(prixNetTtc);
  const horsBareme = commissionDiffereDuBareme(prixNetTtc, commissionSaisieTtc);

  const commercial = calculerPaieCommercialeDepuisSaisieTtc(commissionSaisieTtc);

  return (
    <div className="glass-card p-6 mb-6">
      <h3 className="text-lg font-semibold mb-1 text-slate-800">Tarification</h3>
      <p className="text-xs glass-muted mb-4">
        Commissions mandat en <strong className="text-slate-600">TTC</strong> /{" "}
        <strong className="text-slate-600">HT</strong>. Rémunération commerciale
        (salarié) en <strong className="text-slate-600">brut</strong> — calculée
        sur le CA HT (commission TTC saisie / {(1 + TVA_RATE).toFixed(2)}).
        Détail des tranches dans <strong className="text-slate-600">Facturation</strong>.
        Le barème recommandé sert uniquement à l’alerte de validation.
      </p>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div>
          <label className="glass-label">
            Prix net vendeur TTC (€) *
          </label>
          <input
            type="number"
            name="prix_net_vendeur"
            value={form.prix_net_vendeur ?? ""}
            onChange={onChange}
            min={0}
            className="glass-input"
            placeholder="Ex: 22000"
          />
        </div>
        <div>
          <label className="glass-label">
            Commission totale TTC (€) *
          </label>
          <input
            type="number"
            name="commission_ttc"
            value={form.commission_ttc ?? ""}
            onChange={onChange}
            min={0}
            className="glass-input"
          />
          <p className="mt-2 text-sm">
            <span className="glass-commission-chip">
              Commission recommandée (TTC) :{" "}
              {recommandeeTtc.toLocaleString("fr-FR")} €
            </span>
          </p>
          {commissionSaisieTtc > 0 && (
            <p className="mt-1 text-xs glass-muted">
              Base HT (saisie / 1,20) :{" "}
              <strong className="text-commission">{commercial.baseHt.toLocaleString("fr-FR")} €</strong>
            </p>
          )}
        </div>
        <div>
          <label className="glass-label">
            Prix affiché TTC (€)
          </label>
          <input
            type="number"
            name="prix_affiche"
            value={form.prix_affiche ?? ""}
            onChange={onChange}
            min={0}
            className="glass-input glass-input-readonly"
            readOnly
          />
        </div>
      </div>

      <p className="mt-3 text-sm glass-muted">
        <strong className="text-slate-600">Marge TTC</strong> (prix affiché TTC − prix net TTC) :{" "}
        <span className="font-semibold text-slate-800">
          {margeTtc.toLocaleString("fr-FR")} € TTC
        </span>
      </p>

      {horsBareme && prixNetTtc > 0 && (
        <div role="alert" className="mt-3 glass-alert-validation">
          Attention : la commission TTC diffère du barème forfaitaire client,
          une validation sera nécessaire.
        </div>
      )}
    </div>
  );
}
