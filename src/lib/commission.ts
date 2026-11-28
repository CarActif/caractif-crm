/** Taux de TVA appliqué aux conversions TTC → HT. */
export const TVA_RATE = 0.2;

/** @deprecated Utiliser TVA_RATE */
export const TVA_DEFAULT = TVA_RATE;

/** Montant TTC → HT : HT = TTC / (1 + TVA_RATE), arrondi à l'euro. */
export function ttcVersHt(
  montantTtc: number | string | null | undefined,
  tauxTva = TVA_RATE
): number {
  const ttc = Number(montantTtc) || 0;
  if (ttc <= 0) return 0;
  return Math.round(ttc / (1 + tauxTva));
}

/** Marge TTC = prix affiché TTC − prix net vendeur TTC. */
export function calculerMargeTtc(
  prixAfficheTtc: number | string | null | undefined,
  prixNetVendeurTtc: number | string | null | undefined
): number {
  const affiche = Number(prixAfficheTtc) || 0;
  const net = Number(prixNetVendeurTtc) || 0;
  return Math.max(0, Math.round(affiche - net));
}

/** @deprecated Utiliser calculerMargeTtc */
export const calculerCaTtc = calculerMargeTtc;

/** @deprecated Utiliser calculerMargeTtc ou ca_ht (commission HT) */
export const calculerCaHT = calculerMargeTtc;

/** Barème forfaitaire en TTC selon le prix net vendeur TTC. */
export function getCommissionRecommandeeTtc(
  prixNetVendeurTtc: number | string | null | undefined
): number {
  const net = Math.max(0, Number(prixNetVendeurTtc) || 0);

  if (net <= 15000) return 1490;
  if (net <= 25000) return 1490;
  if (net <= 35000) return 1990;
  if (net <= 45000) return 2490;
  if (net <= 60000) return 2990;
  if (net <= 90000) return 3990;
  if (net <= 120000) return 4990;
  if (net <= 150000) return 5990;
  return 5990;
}

/** Barème converti en HT pour calculs internes (répartition, reporting paie). */
export function getCommissionRecommandeeHt(
  prixNetVendeurTtc: number | string | null | undefined
): number {
  return ttcVersHt(getCommissionRecommandeeTtc(prixNetVendeurTtc));
}

/** Alias affichage client — montant TTC du barème. */
export const getCommissionRecommandee = getCommissionRecommandeeTtc;

export function commissionDiffereDuBareme(
  prixNetVendeurTtc: number | string | null | undefined,
  commissionSaisieTtc: number | string | null | undefined
): boolean {
  const net = Number(prixNetVendeurTtc) || 0;
  const saisie = Number(commissionSaisieTtc) || 0;
  if (!net) return false;
  return getCommissionRecommandeeTtc(net) !== saisie;
}

export function doitValiderCommission(
  prixNetVendeurTtc: number | string | null | undefined,
  commissionSaisieTtc: number | string | null | undefined
): boolean {
  return commissionDiffereDuBareme(prixNetVendeurTtc, commissionSaisieTtc);
}

/** Paliers progressifs — commission commerciale HT (base = commission TTC / 1,20). */
export const TRANCHES_COMMISSION_COMMERCIALE = [
  { max: 2999.99, rate: 0.15, label: '0 – 2 999,99 €' },
  { max: 4999.99, rate: 0.2, label: '3 000 – 4 999,99 €' },
  { max: 7999.99, rate: 0.25, label: '5 000 – 7 999,99 €' },
  { max: 11999.99, rate: 0.3, label: '8 000 – 11 999,99 €' },
  { max: 14999.99, rate: 0.35, label: '12 000 – 14 999,99 €' },
  { max: Infinity, rate: 0.4, label: '15 000 € et +' },
] as const;

/**
 * Commission totale TTC saisie par le commercial (champ commission_ttc).
 * Ne jamais passer le montant recommandé ici.
 */
export function parseCommissionSaisieTtc(
  commissionSaisieTtc: number | string | null | undefined
): number {
  return Math.max(0, Number(commissionSaisieTtc) || 0);
}

/** Base HT = CommissionSaisieTTC / (1 + TVA_RATE). */
export function baseHtDepuisCommissionSaisieTtc(
  commissionSaisieTtc: number | string | null | undefined
): number {
  return ttcVersHt(parseCommissionSaisieTtc(commissionSaisieTtc), TVA_RATE);
}

/** @deprecated Utiliser baseHtDepuisCommissionSaisieTtc */
export const baseHtDepuisCommissionTtc = baseHtDepuisCommissionSaisieTtc;

export type TrancheCommissionDetail = {
  label: string;
  base: number;
  rate: number;
  montant: number;
};

/** Détail du calcul progressif cumulatif sur la base HT. */
export function getCommissionCommercialeCumuleeDetail(
  baseHt: number | string | null | undefined
): {
  baseHt: number;
  total: number;
  breakdown: TrancheCommissionDetail[];
} {
  const base = Math.max(0, Number(baseHt) || 0);
  let prevMax = 0;
  const breakdown: TrancheCommissionDetail[] = [];
  let total = 0;

  for (const tranche of TRANCHES_COMMISSION_COMMERCIALE) {
    if (base <= prevMax) break;

    const montantTranche = Math.min(base, tranche.max) - prevMax;
    if (montantTranche > 0) {
      const montant = montantTranche * tranche.rate;
      breakdown.push({
        label: tranche.label,
        base: Math.round(montantTranche * 100) / 100,
        rate: tranche.rate,
        montant: Math.round(montant * 100) / 100,
      });
      total += montant;
    }
    prevMax = tranche.max;
  }

  return {
    baseHt: base,
    total: Math.round(total * 100) / 100,
    breakdown,
  };
}

/** Commission commerciale HT (tranches progressives cumulées). */
export function getCommissionCommercialeCumulee(
  baseHt: number | string | null | undefined
): number {
  return getCommissionCommercialeCumuleeDetail(baseHt).total;
}

/**
 * Paie commerciale HT : UNIQUEMENT à partir de la commission TTC saisie.
 * CommissionSaisieTTC → BaseHT → getCommissionCommercialeCumulee(BaseHT).
 * Le barème recommandé n'intervient pas dans ce calcul.
 */
export function calculerPaieCommercialeDepuisSaisieTtc(
  commissionSaisieTtc: number | string | null | undefined
) {
  const commission_saisie_ttc = parseCommissionSaisieTtc(commissionSaisieTtc);
  const baseHt = baseHtDepuisCommissionSaisieTtc(commission_saisie_ttc);
  const detail = getCommissionCommercialeCumuleeDetail(baseHt);
  return {
    commission_saisie_ttc,
    baseHt,
    ...detail,
  };
}

/** @deprecated Utiliser calculerPaieCommercialeDepuisSaisieTtc */
export const getCommissionCommercialeDepuisTtc =
  calculerPaieCommercialeDepuisSaisieTtc;

export const BAREME_COMMISSION_LABELS = [
  { label: '0 – 15 000 €', montantTtc: 1490 },
  { label: '15 001 – 25 000 €', montantTtc: 1490 },
  { label: '25 001 – 35 000 €', montantTtc: 1990 },
  { label: '35 001 – 45 000 €', montantTtc: 2490 },
  { label: '45 001 – 60 000 €', montantTtc: 2990 },
  { label: '60 001 – 90 000 €', montantTtc: 3990 },
  { label: '90 001 – 120 000 €', montantTtc: 4990 },
  { label: '120 001 – 150 000 €', montantTtc: 5990 },
] as const;

/** Enrichit un mandat : saisies TTC + dérivés HT (CA HT = commission HT). */
export function enrichirMandatCommission(row: {
  prix_affiche?: number | null;
  prix_net_vendeur?: number | null;
  commission_ttc?: number | null;
  validation_requise?: boolean | null;
}) {
  const prix_net_vendeur_ttc = Number(row.prix_net_vendeur) || 0;
  /** Montant réel saisi — seule source du calcul de paie commerciale. */
  const commission_saisie_ttc = parseCommissionSaisieTtc(row.commission_ttc);
  const commission_ttc = commission_saisie_ttc;
  const prix_affiche_ttc =
    Number(row.prix_affiche) || prix_net_vendeur_ttc + commission_saisie_ttc;

  const prix_net_vendeur_ht = ttcVersHt(prix_net_vendeur_ttc);
  const commission_ht = ttcVersHt(commission_saisie_ttc);
  const prix_affiche_ht = ttcVersHt(prix_affiche_ttc);
  const marge_ttc = calculerMargeTtc(prix_affiche_ttc, prix_net_vendeur_ttc);

  /** Informatif / validation uniquement — jamais utilisé pour la paie. */
  const commission_recommandee_ttc =
    getCommissionRecommandeeTtc(prix_net_vendeur_ttc);
  const commission_recommandee_ht = ttcVersHt(commission_recommandee_ttc);
  const commission_bareme_ht = commission_recommandee_ht;

  const paie = calculerPaieCommercialeDepuisSaisieTtc(commission_saisie_ttc);
  const base_ht = paie.baseHt;
  const commercial = {
    baseHt: paie.baseHt,
    total: paie.total,
    breakdown: paie.breakdown,
  };

  /** CA HT période = base HT (commission TTC / 1,20). */
  const ca_ht = base_ht;

  return {
    ...row,
    prix_net_vendeur: prix_net_vendeur_ttc,
    prix_net_vendeur_ttc,
    prix_net_vendeur_ht,
    prix_affiche: prix_affiche_ttc,
    prix_affiche_ttc,
    prix_affiche_ht,
    commission_ttc,
    commission_ht,
    base_ht,
    marge_ttc,
    ca_ht,
    commission_commerciale_ht: commercial.total,
    commission_commerciale_detail: commercial.breakdown,
    commission_recommandee_ttc,
    commission_recommandee_ht,
    /** @deprecated Alias affichage client */
    commission_recommandee: commission_recommandee_ttc,
    commission_brute_ttc: commission_recommandee_ttc,
    commission_brute_ht: commission_bareme_ht,
    validation_requise: Boolean(row.validation_requise),
  };
}

export function agregerFacturation(
  rows: ReturnType<typeof enrichirMandatCommission>[]
) {
  const totalCaHt = rows.reduce((s, r) => s + r.ca_ht, 0);
  /** Tranches progressives appliquées sur le CA HT cumulé de la période. */
  const paiePeriode = getCommissionCommercialeCumuleeDetail(totalCaHt);
  const totalCommissionCommercialeHt = paiePeriode.total;
  const totalCommissionSaisieHt = rows.reduce((s, r) => s + r.commission_ht, 0);
  const totalCommissionBaremeHt = rows.reduce(
    (s, r) => s + r.commission_brute_ht,
    0
  );
  const totalCommissionSaisieTtc = rows.reduce(
    (s, r) => s + r.commission_ttc,
    0
  );
  const totalCommissionBaremeTtc = rows.reduce(
    (s, r) => s + r.commission_brute_ttc,
    0
  );
  const validationsRequises = rows.filter((r) => r.validation_requise).length;

  const tauxEffectifHt =
    totalCaHt > 0
      ? (totalCommissionCommercialeHt / totalCaHt) * 100
      : 0;

  return {
    totalCaHt,
    totalCommissionCommercialeHt,
    totalCommissionSaisieHt,
    totalCommissionBaremeHt,
    totalCommissionSaisieTtc,
    totalCommissionBaremeTtc,
    totalMargeTtc: rows.reduce((s, r) => s + r.marge_ttc, 0),
    tauxEffectifHt,
    validationsRequises,
    nbVentes: rows.length,
  };
}
