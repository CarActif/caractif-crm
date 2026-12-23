import { calculerValeur, pointsAttention, FICHE_VIDE, Fiche, Comparable, energieDe } from './avisValeur';

const fiche: Fiche = { ...FICHE_VIDE, marque: 'Peugeot', modele: '308', annee: 2019, kilometrage: 80000, prix: 15900, carburant: 'Diesel', boite: 'Manuelle' };
const comp = (id: string, annee: number, km: number, prix: number): Comparable => ({ id, source: 'annonce', libelle: 'Peugeot 308', annee, km, prix });

describe('avisValeur', () => {
  it('ne change pas le prix d\'une annonce identique', () => {
    const v = calculerValeur(fiche, [comp('a', 2019, 80000, 14000)]);
    expect(v.centrale).toBe(14000);
  });
  it('ajuste selon les coefficients de CarActif (100 € par 1000 km, 1200 € par an)', () => {
    // comparable plus ancien d'1 an et avec 10 000 km de plus : +1 000 + 1 200
    const v = calculerValeur(fiche, [comp('a', 2018, 90000, 14000)]);
    expect(v.centrale).toBe(16200);
  });
  it('donne basse, médiane et haute, et le verdict au-dessus du marché', () => {
    const v = calculerValeur(fiche, [comp('a', 2019, 80000, 13900), comp('b', 2019, 80000, 14500), comp('c', 2019, 80000, 16800)]);
    expect(v.basse).toBe(13900);
    expect(v.haute).toBe(16800);
    expect(v.centrale).toBe(14500);
    expect(v.fiable).toBe(true);
    expect(v.verdict).toBe('au_dessus');
  });
  it('reste inconnu sans comparable exploitable', () => {
    const v = calculerValeur(fiche, [comp('a', 2019, 80000, 0)]);
    expect(v.verdict).toBe('inconnu');
    expect(v.fiable).toBe(false);
  });
  it('signale la distribution pour un diesel à 160 000 km et pas pour un électrique', () => {
    const p = pointsAttention({ ...fiche, kilometrage: 160000 }, 2026);
    expect(p.find(x => x.id === 'distribution')?.niveau).toBe('prioritaire');
    expect(p.find(x => x.id === 'depollution')).toBeTruthy();
    const e = pointsAttention({ ...fiche, carburant: 'Électrique', kilometrage: 160000 }, 2026);
    expect(e.find(x => x.id === 'distribution')).toBeUndefined();
    expect(e.find(x => x.id === 'batterie_traction')).toBeTruthy();
  });
  it('reconnaît les carburants', () => {
    expect(energieDe('Hybride rechargeable')).toBe('hybride');
    expect(energieDe('Gazole')).toBe('diesel');
  });
});
