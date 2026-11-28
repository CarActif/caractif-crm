import {
  TVA_RATE,
  ttcVersHt,
  baseHtDepuisCommissionSaisieTtc,
  getCommissionRecommandeeTtc,
  getCommissionCommercialeCumulee,
  getCommissionCommercialeCumuleeDetail,
  calculerPaieCommercialeDepuisSaisieTtc,
  enrichirMandatCommission,
  agregerFacturation,
} from './commission';

describe('getCommissionCommercialeCumulee', () => {
  it('exemple BaseHT = 3500 € : (2999,99 × 15 %) + (500,01 × 20 %)', () => {
    const detail = getCommissionCommercialeCumuleeDetail(3500);
    expect(detail.breakdown).toHaveLength(2);
    expect(detail.breakdown[0].base).toBe(2999.99);
    expect(detail.breakdown[0].montant).toBeCloseTo(2999.99 * 0.15, 2);
    expect(detail.breakdown[1].base).toBeCloseTo(500.01, 2);
    expect(detail.breakdown[1].montant).toBeCloseTo(500.01 * 0.2, 2);
    expect(getCommissionCommercialeCumulee(3500)).toBeCloseTo(
      2999.99 * 0.15 + 500.01 * 0.2,
      2
    );
  });

  it('BaseHT = 0 → commission 0', () => {
    expect(getCommissionCommercialeCumulee(0)).toBe(0);
  });
});

describe('baseHtDepuisCommissionSaisieTtc', () => {
  it('BaseHT = CommissionSaisieTTC / 1,20', () => {
    expect(baseHtDepuisCommissionSaisieTtc(1200)).toBe(1000);
    expect(TVA_RATE).toBe(0.2);
  });
});

describe('calculerPaieCommercialeDepuisSaisieTtc', () => {
  it('utilise la saisie, pas le barème recommandé', () => {
    const saisie = 5000;
    const recommandee = getCommissionRecommandeeTtc(20000);
    expect(recommandee).toBe(1490);
    expect(saisie).not.toBe(recommandee);

    const paie = calculerPaieCommercialeDepuisSaisieTtc(saisie);
    const paieSiRecommandee = calculerPaieCommercialeDepuisSaisieTtc(recommandee);
    expect(paie.total).not.toBe(paieSiRecommandee.total);
    expect(paie.commission_saisie_ttc).toBe(5000);
    expect(paie.baseHt).toBe(baseHtDepuisCommissionSaisieTtc(5000));
    expect(paie.total).toBe(getCommissionCommercialeCumulee(paie.baseHt));
  });
});

describe('enrichirMandatCommission', () => {
  it('paie basée sur commission_ttc saisie, recommandé séparé', () => {
    const row = enrichirMandatCommission({
      prix_net_vendeur: 20000,
      prix_affiche: 25000,
      commission_ttc: 5000,
    });
    expect(row.commission_recommandee_ttc).toBe(1490);
    expect(row.commission_commerciale_ht).toBe(
      calculerPaieCommercialeDepuisSaisieTtc(5000).total
    );
    expect(row.commission_commerciale_ht).not.toBe(
      calculerPaieCommercialeDepuisSaisieTtc(1490).total
    );
  });
});

describe('agregerFacturation', () => {
  it('calcule la commission commerciale HT sur le CA HT cumulé de la période', () => {
    const rows = [
      enrichirMandatCommission({
        prix_net_vendeur: 20000,
        commission_ttc: 4200,
      }),
    ];
    const agg = agregerFacturation(rows);
    expect(agg.totalCaHt).toBe(
      calculerPaieCommercialeDepuisSaisieTtc(4200).baseHt,
    );
    expect(agg.totalCommissionCommercialeHt).toBe(
      getCommissionCommercialeCumulee(agg.totalCaHt),
    );
  });

  it('applique les tranches sur le CA HT cumulé (plusieurs ventes)', () => {
    const rows = [
      enrichirMandatCommission({ prix_net_vendeur: 10000, commission_ttc: 2400 }),
      enrichirMandatCommission({ prix_net_vendeur: 15000, commission_ttc: 2400 }),
    ];
    const agg = agregerFacturation(rows);
    expect(agg.totalCaHt).toBe(2000 + 2000);
    expect(agg.totalCommissionCommercialeHt).toBe(
      getCommissionCommercialeCumulee(4000),
    );
    expect(agg.totalCommissionCommercialeHt).not.toBe(
      rows[0].commission_commerciale_ht + rows[1].commission_commerciale_ht,
    );
  });
});
