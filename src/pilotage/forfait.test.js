import { readFileSync } from "fs";
import { assembler, creerMoteur } from "./moteur";
const structure = JSON.parse(readFileSync("src/pilotage/structure.json", "utf8"));
// Valeurs d'exemple, sans lien avec le modèle réel.
const V = {
  "Forfait INDÉ!B1": 120, "Forfait INDÉ!B2": 3, "INDEPENDANTS!A2": 10, "Paramètres INDÉ!B1": 0.2, "Paramètres INDÉ!B2": 2, "Paramètres ventes CDI!B1": 0.2,
  "Coûts unitaires!B2": 100, "Barème commission!B2": 100000, "Barème commission!C2": 1200, "Exemple vente!B2": 10000,
  "Barème INDÉPENDANTS!B2": 100000, "Barème INDÉPENDANTS!C2": 0.5,
};
for (let r = 2; r <= 9; r++) V[`Barème commission!C${r}`] = 1200; // 1 000 € HT par vente
const calc = (c = {}, v = V) => { const M = assembler(structure, v); const E = creerMoteur(M).engine({ cells: c, rows: [] }); return (k) => E.val(k); };

test("sous le seuil : le forfait entre dans le C.A, la TVA et la trésorerie", () => {
  const avec = calc(), sans = calc({ "Forfait INDÉ!B1": 0 });
  expect(avec("Forfait INDÉ!B7")).toBe(1200);
  const d = (k) => avec(k) - sans(k);
  expect(d("Revenus!B7")).toBeCloseTo(1200);
  expect(d("Revenus!B6")).toBeCloseTo(240);
  expect(d("TRESO TVA!B29")).toBeCloseTo(1440);
  expect(d("TRESO TVA!B31")).toBeCloseTo(240);
  expect(d("Charges société!B30")).toBeCloseTo(1200);
  expect(avec("Forfait INDÉ!B9")).toBeCloseTo(200);
  expect(avec("Barème INDÉPENDANTS!D8")).toBeCloseTo(1000); // 2 ventes à 50 %
  expect(avec("Forfait INDÉ!B10")).toBeCloseTo(880);
});
test("à partir du seuil : tout est remboursé, l'indépendant ne paie rien", () => {
  const g = calc({ "Paramètres INDÉ!B2": 3 });
  expect(g("Forfait INDÉ!B7")).toBe(0);
  expect(g("Forfait INDÉ!B10")).toBe(g("Barème INDÉPENDANTS!D8"));
});
test("la part remboursée peut être forcée", () => expect(calc({ "Forfait INDÉ!B3": 0.25 })("Forfait INDÉ!B7")).toBe(900));
test("sans indépendant, aucun forfait", () => expect(calc({ "INDEPENDANTS!A2": 0 })("Revenus!B8")).toBe(0));
