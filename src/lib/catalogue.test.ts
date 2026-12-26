import { readFileSync, readdirSync } from "fs";
import { choisir, propositions, Catalogue } from "./catalogue";
jest.mock("@/supabaseClient", () => ({ supabase: {} }), { virtual: true });

const lire = (f: string): Catalogue => JSON.parse(readFileSync(`public/catalogue/${f}.json`, "utf8"));
const citroen = lire("citroen");

test("DS5 de 2014 : 2.0 HDi 160 et BlueHDi 180 proposés, finitions Sport Chic", () => {
  const p = propositions(citroen, { marque: "Citroën", modele: "DS5", annee: 2014, carburant: "Diesel" });
  expect(p.motorisations).toEqual(expect.arrayContaining(["2.0 HDi 160 ch", "2.0 BlueHDi 180 ch"]));
  expect(p.finitions).toContain("Sport Chic");
});
test("DS5 de 2012 : pas de BlueHDi", () => {
  const p = propositions(citroen, { modele: "ds5", annee: "2012", carburant: "Diesel" });
  expect(p.motorisations.some((m) => /BlueHDi/.test(m))).toBe(false);
});
test("choisir le moteur remplit puissance, carburant et boîte unique", () => {
  const v = choisir(citroen, { marque: "Citroën", modele: "DS5", annee: 2014, carburant: "" }, "motorisation", "2.0 BlueHDi 180 ch");
  expect(v).toMatchObject({ carburant: "Diesel", puissance_din: 180, boite: "Automatique" });
});
test("changer d'année efface un moteur du catalogue devenu impossible, pas une saisie libre", () => {
  const b = { modele: "DS5", annee: 2014, carburant: "Diesel" };
  expect(choisir(citroen, { ...b, motorisation: "2.0 BlueHDi 180 ch" }, "annee", "2011").motorisation).toBe("");
  expect(choisir(citroen, { ...b, motorisation: "mon moteur" }, "annee", "2011").motorisation).toBe("mon moteur");
});
test("changer de marque vide la suite, rechoisir la même ne change rien", () => {
  const v = { marque: "Citroën", modele: "DS5", finition: "Chic" };
  expect(choisir(citroen, v, "marque", "Peugeot")).toMatchObject({ modele: "", finition: "" });
  expect(choisir(citroen, v, "marque", "CITROEN").modele).toBe("DS5");
});
test("les saisies de l'équipe complètent les listes", () => {
  const p = propositions(citroen, { modele: "DS5", annee: 2014 }, [{ modele: "DS5", motorisation: null, finition: "Édition Faubourg", energie: null }]);
  expect(p.finitions).toContain("Édition Faubourg");
});
test("tous les fichiers du catalogue sont valides", () => {
  readdirSync("public/catalogue").filter((f) => f.endsWith(".json") && f !== "index.json").forEach((f) => {
    Object.values(lire(f.replace(".json", ""))).forEach((x) => x.m.forEach((m) => {
      expect(m[0]).toBeLessThanOrEqual(m[1]); expect(m[0]).toBeGreaterThanOrEqual(2005);
      expect("DEHRLGS").toContain(m[2]); expect(m[5]).toMatch(/^(M|A|MA)$/);
    }));
  });
});
