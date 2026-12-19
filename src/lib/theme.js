// Thèmes d'affichage : chaque personne choisit le sien (mémorisé sur son navigateur, par compte).
import { useSyncExternalStore } from "react";

export const THEMES = [
  { id: "nuit", nom: "Nuit sur la route", desc: "Sombre, route au crépuscule", sombre: true, apercu: "linear-gradient(160deg,#0b1030,#4a2a70 55%,#e8707a)" },
  { id: "minuit", nom: "Minuit", desc: "Très sombre, repose les yeux", sombre: true, apercu: "linear-gradient(160deg,#02030a,#0b0f24 60%,#1a1f3c)" },
  { id: "clair", nom: "Clair", desc: "Blanc, net et lumineux", sombre: false, apercu: "linear-gradient(160deg,#ffffff,#e9eefb 60%,#cfd9f5)" },
  { id: "sable", nom: "Sable", desc: "Clair chaud, façon Night Shift", sombre: false, apercu: "linear-gradient(160deg,#fff8ea,#f4e4c6 60%,#e6c99a)" },
  { id: "ocean", nom: "Océan", desc: "Sombre, bleu et turquoise", sombre: true, apercu: "linear-gradient(160deg,#04202e,#0b5d7a 60%,#2fc4c9)" },
  { id: "aurore", nom: "Aurore", desc: "Coloré, violet et rose vifs", sombre: true, apercu: "linear-gradient(160deg,#2a0f5c,#8a2be2 55%,#ff5fa2)" },
  { id: "graphite", nom: "Graphite", desc: "Sombre, sans couleurs vives", sombre: true, apercu: "linear-gradient(160deg,#111214,#2b2e33 60%,#5a5f68)" },
];

const DEFAUT = "nuit";
const FOND = { nuit: "#0b1030", minuit: "#02030a", clair: "#eef2fb", sable: "#f6ecd9", ocean: "#04202e", aurore: "#2a0f5c", graphite: "#111214" };
const CLE_DERNIER = "caractif.theme";
let courant = DEFAUT;
const ecouteurs = new Set();

function lire(cle) { try { return window.localStorage.getItem(cle); } catch { return null; } }
function ecrire(cle, v) { try { window.localStorage.setItem(cle, v); } catch { /* ignore */ } }
const valide = (id) => THEMES.some((t) => t.id === id);

function appliquer(id) {
  courant = valide(id) ? id : DEFAUT;
  if (typeof document !== "undefined") {
    document.documentElement.dataset.apparence = courant;
    // On recrée la balise : Safari ne relit pas toujours une balise modifiée
    document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.remove());
    const meta = document.createElement("meta");
    meta.name = "theme-color"; meta.content = FOND[courant];
    document.head.appendChild(meta);
    document.documentElement.style.backgroundColor = FOND[courant];
    if (document.body) document.body.style.backgroundColor = FOND[courant];
  }
  ecouteurs.forEach((f) => f());
}

/** À appeler tout de suite au démarrage : évite un flash avec le mauvais thème. */
export function initialiserTheme() { appliquer(lire(CLE_DERNIER) || DEFAUT); }

/** Une fois la personne connue, on reprend le thème choisi sur son compte. */
export function chargerThemeCompte(userId) {
  if (!userId) return;
  const id = lire(`${CLE_DERNIER}.${userId}`);
  if (id && valide(id)) { ecrire(CLE_DERNIER, id); appliquer(id); }
}

export function choisirTheme(id, userId) {
  if (!valide(id)) return;
  ecrire(CLE_DERNIER, id);
  if (userId) ecrire(`${CLE_DERNIER}.${userId}`, id);
  appliquer(id);
}

export function useTheme() {
  const id = useSyncExternalStore((f) => { ecouteurs.add(f); return () => ecouteurs.delete(f); }, () => courant, () => DEFAUT);
  return { id, theme: THEMES.find((t) => t.id === id) || THEMES[0] };
}
