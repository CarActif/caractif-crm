import { supabase } from "@/supabaseClient";

/** [première année, dernière année, carburant, moteur, puissance ch, boîtes "M" "A" "MA", puissance fiscale] */
export type Moteur = [number, number, string, string, number | null, string, number | null];
export type FicheModele = { m: Moteur[]; f?: [number, number, string[]][] };
export type Catalogue = Record<string, FicheModele>;
export type Saisie = { modele: string; motorisation: string | null; finition: string | null; energie: string | null };
export type Vehicule = {
  marque?: string; modele?: string; annee?: string | number | null; carburant?: string; motorisation?: string; boite?: string; finition?: string;
  puissance_din?: number | null; puissance_fiscale?: number | null;
};

export const CARBURANTS: Record<string, string> = { D: "Diesel", E: "Essence", H: "Hybride", R: "Hybride rechargeable", L: "Electrique", G: "GPL", S: "E85 (Ethanol)" };
const BOITES: Record<string, string> = { M: "Manuelle", A: "Automatique" };
export const simplifie = (s: unknown) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
/** Première année couverte par les données officielles. Avant, les moteurs se tapent à la main. */
export const DEBUT = 2005;

/** Retrouve une valeur dans une liste sans tenir compte des majuscules, accents et tirets. */
export const retrouve = (liste: string[], v: unknown) => (v ? liste.find((x) => simplifie(x) === simplifie(v)) : undefined);
export const nomMoteur = (m: Moteur) => [m[3] === "Moteur" ? "" : m[3], m[4] ? `${m[4]} ch` : ""].filter(Boolean).join(" ");

/** Moteurs vendus l'année demandée, avec un an de marge : une voiture est souvent immatriculée l'année suivante. */
export function moteursDe(fiche: FicheModele | undefined, annee: unknown, carburant?: string): Moteur[] {
  const an = Number(annee);
  return (fiche?.m ?? []).filter((m) => an && m[0] - 1 <= an && an <= m[1] + 1 && (!carburant || CARBURANTS[m[2]] === carburant));
}
const uniques = (l: (string | null | undefined)[]) => {
  const vus = new Map<string, string>();
  l.forEach((x) => { const c = simplifie(x); if (c && !vus.has(c)) vus.set(c, String(x)); });
  return [...vus.values()];
};

/** Toutes les listes proposées pour le véhicule en cours de saisie. */
export function propositions(cat: Catalogue | null, v: Vehicule, saisies: Saisie[] = []) {
  const modeles = uniques([...Object.keys(cat ?? {}), ...saisies.map((s) => s.modele)]).sort((a, b) => a.localeCompare(b, "fr", { numeric: true }));
  const cleModele = retrouve(Object.keys(cat ?? {}), v.modele);
  const fiche = cleModele ? cat?.[cleModele] : undefined;
  const an = Number(v.annee);
  const deja = saisies.filter((s) => simplifie(s.modele) === simplifie(v.modele));
  const tous = moteursDe(fiche, v.annee);
  const carburants = Object.values(CARBURANTS).filter((c) => tous.some((m) => CARBURANTS[m[2]] === c));
  const retenus = moteursDe(fiche, v.annee, v.carburant);
  const motorisations = uniques([...retenus.map(nomMoteur), ...deja.filter((s) => !v.carburant || s.energie === v.carburant).map((s) => s.motorisation)]);
  const moteur = retenus.find((m) => simplifie(nomMoteur(m)) === simplifie(v.motorisation));
  const boites = moteur ? moteur[5].split("").map((b) => BOITES[b]) : ["Manuelle", "Automatique"];
  const finitions = uniques([...(fiche?.f ?? []).filter(([a, b]) => an && a - 1 <= an && an <= b + 1).flatMap((x) => x[2]), ...deja.map((s) => s.finition)]);
  return { modeles, fiche, carburants, motorisations, moteur, boites, finitions };
}

/** Applique un choix et remplit ce qui en découle. Ce qui a été tapé à la main n'est jamais effacé pour rien. */
export function choisir(cat: Catalogue | null, v: Vehicule, champ: keyof Vehicule, valeur: string, saisies: Saisie[] = []): Vehicule {
  const n: Vehicule = { ...v, [champ]: valeur };
  if (simplifie(v[champ]) === simplifie(valeur)) return n;
  const vide: Vehicule = { motorisation: "", puissance_din: null, puissance_fiscale: null };
  if (champ === "marque") return { ...n, ...vide, modele: "", carburant: "", boite: "", finition: "" };
  if (champ === "modele") Object.assign(n, vide, { finition: "" });
  if (champ === "annee" || champ === "carburant") {
    const avant = propositions(cat, v, saisies);
    const connu = (avant.fiche?.m ?? []).some((m) => simplifie(nomMoteur(m)) === simplifie(v.motorisation));
    if (connu && !propositions(cat, n, saisies).moteur) Object.assign(n, vide);
  }
  if (champ === "motorisation") {
    const { moteur } = propositions(cat, { ...n, carburant: v.carburant }, saisies);
    if (moteur) { n.puissance_din = moteur[4]; n.puissance_fiscale = moteur[6]; n.carburant = CARBURANTS[moteur[2]]; }
  }
  if (champ !== "boite") {
    const p = propositions(cat, n, saisies);
    if (!n.carburant && p.carburants.length === 1) n.carburant = p.carburants[0];
    if (p.moteur && p.boites.length === 1) n.boite = p.boites[0];
  }
  return n;
}

const cache = new Map<string, Promise<any>>();
const json = (f: string) => {
  if (!cache.has(f)) cache.set(f, fetch(`/catalogue/${f}.json`).then((r) => { if (!r.ok) throw new Error(f); return r.json(); }).catch((e) => { cache.delete(f); throw e; }));
  return cache.get(f)!;
};
export async function chargerCatalogue(marque: string): Promise<Catalogue> {
  const index: [string, string][] = await json("index");
  const e = index.find(([m]) => simplifie(m) === simplifie(marque));
  return e ? json(e[1]) : {};
}
export async function chargerSaisies(marque: string): Promise<Saisie[]> {
  const { data } = await supabase.rpc("catalogue_saisies", { p_marque: marque });
  return data ?? [];
}
