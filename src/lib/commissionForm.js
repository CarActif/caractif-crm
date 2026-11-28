import {
  getCommissionRecommandeeTtc,
  getCommissionRecommandee,
  doitValiderCommission,
  parseCommissionSaisieTtc,
  calculerPaieCommercialeDepuisSaisieTtc,
} from "./commission";

/**
 * Dérivés financiers — source = commission TTC saisie (champ commission_ttc).
 * Le barème recommandé n'entre pas dans ce calcul.
 */
export function computeTarificationFinanciere(commissionSaisieTtc) {
  const paie = calculerPaieCommercialeDepuisSaisieTtc(commissionSaisieTtc);
  return {
    commission_saisie_ttc: paie.commission_saisie_ttc,
    base_ht: paie.baseHt,
    commission_commerciale_ht: paie.total,
    commission_commerciale_detail: paie.breakdown,
  };
}

/** Pré-remplit la commission recommandée seulement si le champ est vide ou encore au barème précédent. */
function shouldPrefillCommissionFromBareme(prevForm, newNet) {
  const saisie = parseCommissionSaisieTtc(prevForm.commission_ttc);
  if (!saisie) return true;
  const prevNet = Number(prevForm.prix_net_vendeur) || 0;
  if (prevNet <= 0) return false;
  return saisie === getCommissionRecommandeeTtc(prevNet);
}

/** Met à jour commission / prix affiché / validation après changement champ tarification. */
export function applyTarificationChange(prevForm, name, value) {
  const updated = { ...prevForm, [name]: value };
  const net = Number(updated.prix_net_vendeur) || 0;

  if (name === "prix_net_vendeur") {
    if (shouldPrefillCommissionFromBareme(prevForm, net)) {
      updated.commission_ttc = String(getCommissionRecommandeeTtc(net));
    }
    const saisie = parseCommissionSaisieTtc(updated.commission_ttc);
    updated.prix_affiche = String(net + saisie);
  } else if (name === "commission_ttc") {
    const saisie = parseCommissionSaisieTtc(value);
    updated.commission_ttc = value;
    updated.prix_affiche = String(net + saisie);
  } else if (name === "prix_affiche") {
    updated.prix_affiche = value;
  }

  updated.validation_requise = doitValiderCommission(
    updated.prix_net_vendeur,
    updated.commission_ttc
  );

  return {
    ...updated,
    ...computeTarificationFinanciere(updated.commission_ttc),
  };
}

export function tarificationPayload(form) {
  const prix_net_vendeur = form.prix_net_vendeur
    ? parseInt(String(form.prix_net_vendeur), 10)
    : null;
  const commission_ttc = form.commission_ttc
    ? parseInt(String(form.commission_ttc), 10)
    : null;
  const prix_affiche =
    prix_net_vendeur != null && commission_ttc != null
      ? prix_net_vendeur + commission_ttc
      : form.prix_affiche
        ? parseInt(String(form.prix_affiche), 10)
        : null;

  return {
    prix_net_vendeur,
    commission_ttc,
    prix_affiche,
    validation_requise: doitValiderCommission(
      prix_net_vendeur,
      commission_ttc
    ),
  };
}

/** Recalcule validation + paie à partir de la commission TTC enregistrée/saisie. */
export function enrichValidationRequise(row) {
  if (!row || typeof row !== "object") return row;
  const fin = computeTarificationFinanciere(row.commission_ttc);
  return {
    ...row,
    ...fin,
    validation_requise:
      row.validation_requise ??
      doitValiderCommission(row.prix_net_vendeur, row.commission_ttc),
  };
}

export {
  getCommissionRecommandeeTtc,
  getCommissionRecommandee,
  parseCommissionSaisieTtc,
  calculerPaieCommercialeDepuisSaisieTtc,
};
