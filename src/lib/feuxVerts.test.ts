import { bilanMandats, etatFeu, netConseille, positionPrix } from "./feuxVerts";

test("marché 18 000 : net conseillé 16 510, affiché 18 000", () => {
  expect(netConseille(18000)).toBe(16510);
  expect(positionPrix(16510, 18000)).toMatchObject({ prixAffiche: 18000, niveau: "bon" });
});
test("17 500 net affiche 18 990 : au-dessus de 5 %", () => {
  expect(positionPrix(17500, 18000)).toMatchObject({ prixAffiche: 18990, ecart: 990, ecartPct: 5.5, niveau: "cher" });
  expect(positionPrix(17000, 18000).niveau).toBe("limite");
});
test("le net conseillé ne dépasse jamais le marché, y compris aux changements de palier", () => {
  for (let v = 3000; v < 130000; v += 370) {
    const n = netConseille(v)!;
    expect(positionPrix(n, v).prixAffiche).toBeLessThanOrEqual(v);
  }
});
test("sans valeur de marché : inconnu", () => {
  expect(netConseille(null)).toBeNull();
  expect(positionPrix(10000, null).niveau).toBe("inconnu");
});
test("expiration et bilan", () => {
  expect(etatFeu({ statut: "valide", expire_le: "2026-01-01" }, new Date("2026-02-01"))).toBe("expire");
  expect(etatFeu({ statut: "refuse" })).toBe("refuse");
  expect(bilanMandats([{ statut: "Vendu" }, { statut: "Publié" }, { statut: "Retiré" }])).toEqual({ entres: 3, vendus: 1, perdus: 1, enCours: 1, taux: 33 });
  expect(bilanMandats([]).taux).toBeNull();
});
