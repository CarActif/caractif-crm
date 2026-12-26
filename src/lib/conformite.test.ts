import { bilanFiche, etatFiche, parSection, synthese, type Point } from "./conformite";

const pt = (code: string, section = "A", so = false): Point => ({ code, ordre: 1, section, libelle: code, article: null, types: [code], so_possible: so });
const pts = [pt("a"), pt("b", "B", true), pt("c")];

test("fiche incomplète : jamais conforme", () => {
  const b = bilanFiche(pts, { a: { r: "oui" } });
  expect(b).toMatchObject({ oui: 1, reste: 2, complet: false, conforme: false, sansPreuve: 1 });
});
test("que du oui et du sans objet : conforme", () => {
  const b = bilanFiche(pts, { a: { r: "oui" }, b: { r: "so" }, c: { r: "oui" } }, ["a", "c"]);
  expect(b).toMatchObject({ conforme: true, sansPreuve: 0, so: 1 });
});
test("un seul non : non conforme", () => {
  expect(bilanFiche(pts, { a: { r: "oui" }, b: { r: "so" }, c: { r: "non" } }).conforme).toBe(false);
});
test("aucun point chargé : pas conforme par défaut", () => {
  expect(bilanFiche([], {}).conforme).toBe(false);
});
test("sections et synthèse", () => {
  expect(parSection(pts).map((s) => s.points.length)).toEqual([2, 1]);
  expect(etatFiche(null)).toBe("a_faire");
  expect(synthese(["conforme", "conforme", "non_conforme", "a_faire"])).toMatchObject({ validees: 3, taux: 67, total: 4 });
  expect(synthese(["a_faire"]).taux).toBeNull();
});
