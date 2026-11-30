// Calcul des garanties Auto Confiance (Opteven). Clients particuliers : prix client en TTC (tarif HTVA de la fiche Opteven).
// La garantie Classique 3 mois sans option est incluse dans la commission du mandat : gratuite pour le client, sans commission.
// Dès qu'une option est ajoutée à la Classique 3 mois, le client paie la garantie complète + les options.
// Toute garantie supérieure remplace la base (qui n'est alors plus achetée) et est facturée en entier : coût TTC + marge CarActif.
// Le commercial touche une part (brute) de la marge HT.
export const arrondi = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

export function calculerOffres({ age, km, coef = 1, niveaux, tarifs, options, margePct, partPct, tvaPct = 20, sousGarantieConstructeur = false, moisConstructeur = 12 }) {
  if (age == null || km == null || Number.isNaN(age) || Number.isNaN(km)) return [];
  const trancheDe = (code) => {
    const lignes = tarifs.filter((t) => t.niveau === code && !t.mensuel);
    return [...new Set(lignes.map((t) => t.tranche))].sort((a, b) => a - b)
      .map((tr) => lignes.find((l) => l.tranche === tr)).find((l) => age <= l.age_max && km <= l.km_max);
  };
  // Coût = tarif HTVA Opteven (dépôt-vente, sans déclaration d'achat). Marge CarActif en HT.
  // Prix client TTC = (coût HT + marge) x (1 + TVA). Commission du commercial = part (brute) de la marge HT.
  const calc = (coutHt) => {
    const margeHt = arrondi(coutHt * margePct / 100);
    const prixHt = arrondi(coutHt + margeHt);
    return { cout: arrondi(coutHt), margeHt, prixHt, prixTtc: arrondi(prixHt * (1 + tvaPct / 100)), commission: arrondi(margeHt * partPct / 100) };
  };
  const res = [];
  for (const n of [...niveaux].sort((a, b) => b.ordre - a.ordre)) {
    const tranche = trancheDe(n.code);
    const offres = [];
    if (tranche) {
      for (const t of tarifs.filter((l) => l.niveau === n.code && !l.mensuel && l.tranche === tranche.tranche).sort((a, b) => a.duree_mois - b.duree_mois)) {
        const cout = t.prix_htva * coef;
        offres.push({
          duree: t.duree_mois, coutGarantie: arrondi(cout),
          incluse: n.code === "classique" && t.duree_mois === 3,
          ...calc(cout),
          options: options.filter((o) => o.niveau === n.code && !o.mensuel && o.duree_mois === t.duree_mois)
            .map((o) => ({ code: o.code, libelle: o.libelle, cout: arrondi(o.prix_htva * coef), ...calc(o.prix_htva * coef) })),
        });
      }
    }
    if (n.code === "excellence" && sousGarantieConstructeur && km <= 50000) {
      const t = tarifs.find((x) => x.niveau === "excellence" && x.mensuel);
      if (t) {
        const m = Math.min(36, Math.max(1, moisConstructeur));
        offres.unshift({ duree: m, mensuelle: true, coutGarantie: arrondi(t.prix_htva * coef * m), incluse: false, ...calc(t.prix_htva * coef * m),
          options: options.filter((o) => o.niveau === "excellence" && o.mensuel).map((o) => ({ code: o.code, libelle: o.libelle, cout: arrondi(o.prix_htva * coef * m), ...calc(o.prix_htva * coef * m) })) });
      }
    }
    res.push({ niveau: n, eligible: offres.length > 0, offres });
  }
  return res;
}
