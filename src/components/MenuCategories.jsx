// Catégories repliables du menu latéral (partagé entre le menu bureau et le tiroir mobile).
import { useState } from "react";
import { useLocation } from "react-router-dom";
import { ChevronDown } from "lucide-react";
import { grouper } from "@/config/navigation";

const CLE = "caractif.menu.categories";

function lire() {
  try { return JSON.parse(window.localStorage.getItem(CLE) || "{}") || {}; } catch { return {}; }
}

function actif(items, pathname) {
  return items.some((i) => (i.exact ? pathname === i.path : pathname === i.path || pathname.startsWith(i.path + "/")));
}

/**
 * items : liste de liens. rendu(liste) : affiche une liste de liens.
 * replie : true quand le menu bureau est réduit à ses icônes (pas de titres, juste des séparateurs).
 */
export default function MenuCategories({ items, rendu, replie = false, classeListe = "space-y-0.5", classeTitre = "rail-titre" }) {
  const { pathname } = useLocation();
  const { libres, groupes } = grouper(items);
  const [etat, setEtat] = useState(lire);

  const estOuvert = (g) => (g.titre in etat ? !!etat[g.titre] : actif(g.items, pathname));
  const basculer = (g) => {
    const suivant = { ...etat, [g.titre]: !estOuvert(g) };
    setEtat(suivant);
    try { window.localStorage.setItem(CLE, JSON.stringify(suivant)); } catch { /* ignoré */ }
  };

  return (
    <div>
      {libres.length > 0 && <div className={classeListe}>{rendu(libres)}</div>}
      {groupes.map((g) => {
        if (replie) {
          return (
            <div key={g.titre} className="mt-3">
              <div className="rail-sep" />
              <div className={classeListe}>{rendu(g.items)}</div>
            </div>
          );
        }
        const ouvert = estOuvert(g);
        const contientActif = actif(g.items, pathname);
        return (
          <div key={g.titre} className="mt-3">
            <button type="button" onClick={() => basculer(g)} aria-expanded={ouvert} className={`menu-cat ${contientActif ? "menu-cat-actif" : ""} ${classeTitre}`}>
              <span>{g.titre}</span>
              <ChevronDown className={`h-4 w-4 transition-transform ${ouvert ? "" : "-rotate-90"}`} />
            </button>
            {ouvert && <div className={classeListe}>{rendu(g.items)}</div>}
          </div>
        );
      })}
    </div>
  );
}
