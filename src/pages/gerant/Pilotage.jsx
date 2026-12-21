import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTheme } from "@/lib/theme";
import { useCurrentAgent } from "@/context/CurrentAgentContext";
import { chargerValeurs, chargerScenarios, enregistrerScenario, supprimerScenario } from "@/lib/gerant/pilotage";
import { assembler } from "@/pilotage/moteur";
import { monterPilotage } from "@/pilotage/interface";
import structure from "@/pilotage/structure.json";

/** Pilotage financier : simulateur du gérant (charges, équipe, TVA, garanties, budget perso). */
export default function Pilotage() {
  const hote = useRef(null);
  const navigate = useNavigate();
  const naviguer = useRef(navigate);
  naviguer.current = navigate;
  const { id: themeId, theme } = useTheme();
  const { isGerant } = useCurrentAgent();
  const [etat, setEtat] = useState("chargement");
  const [essai, setEssai] = useState(0);

  useEffect(() => {
    if (!isGerant) return undefined;
    let annule = false;
    let fermer;
    setEtat("chargement");
    Promise.all([chargerValeurs(), chargerScenarios()])
      .then(([valeurs, scenarios]) => {
        if (annule || !hote.current) return;
        const racine = hote.current.shadowRoot || hote.current.attachShadow({ mode: "open" });
        fermer = monterPilotage({
          racine,
          M: assembler(structure, valeurs),
          scenarios,
          stockage: { charger: chargerScenarios, enregistrer: enregistrerScenario, supprimer: supprimerScenario },
          vueInitiale: new URLSearchParams(window.location.search).get("vue"),
          surVue: (v) => naviguer.current({ search: v === "bord" ? "" : `?vue=${v}` }, { replace: true }),
          enHaut: () => { hote.current?.closest(".app-main")?.scrollTo(0, 0); window.scrollTo(0, 0); },
        });
        setEtat("pret");
      })
      .catch((e) => { console.error("Pilotage", e); if (!annule) setEtat("erreur"); });
    return () => { annule = true; fermer?.(); };
  }, [isGerant, essai]);

  const reessayer = useCallback(() => setEssai((n) => n + 1), []);
  if (!isGerant) return null;

  return (
    <div className="space-y-4">
      <h1 className="glass-heading">Pilotage financier</h1>
      {etat === "chargement" && <p className="text-sm glass-muted">Chargement…</p>}
      {etat === "erreur" && (
        <div className="glass-card p-4 space-y-3">
          <p>Les données du pilotage n'ont pas pu être chargées.</p>
          <button type="button" className="glass-btn-secondary" onClick={reessayer}>Réessayer</button>
        </div>
      )}
      <div ref={hote} data-theme-crm={themeId} data-sombre={theme.sombre ? "" : undefined} />
    </div>
  );
}
