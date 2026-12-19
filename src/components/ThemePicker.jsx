// Petite clé à molette : choix du thème d'affichage (7 propositions).
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Settings, Check, X } from "lucide-react";
import { THEMES, choisirTheme, useTheme } from "@/lib/theme";
import { useCurrentAgent } from "@/context/CurrentAgentContext";

export default function ThemePicker({ className = "rail-toggle", label = "Réglages d'affichage" }) {
  const [ouvert, setOuvert] = useState(false);
  const { id } = useTheme();
  const { agent } = useCurrentAgent();

  useEffect(() => {
    if (!ouvert) return undefined;
    const fermer = (e) => { if (e.key === "Escape") setOuvert(false); };
    window.addEventListener("keydown", fermer);
    return () => window.removeEventListener("keydown", fermer);
  }, [ouvert]);

  return (
    <>
      <button type="button" onClick={() => setOuvert(true)} className={className} aria-label={label} title={label}>
        <Settings className="h-4 w-4" />
      </button>
      {createPortal(
        <AnimatePresence>
          {ouvert && (
            <motion.div className="theme-fond" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} onClick={() => setOuvert(false)}>
              <motion.div
                role="dialog" aria-modal="true" aria-label="Réglages d'affichage"
                className="theme-boite"
                initial={{ opacity: 0, y: 24, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 24, scale: 0.97 }}
                transition={{ type: "spring", stiffness: 380, damping: 34 }}
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <h2 className="theme-titre">Apparence</h2>
                    <p className="theme-sous">Choisis le thème de ton CRM. Il ne change que ton affichage.</p>
                  </div>
                  <button type="button" onClick={() => setOuvert(false)} className="theme-fermer" aria-label="Fermer"><X className="h-4 w-4" /></button>
                </div>
                <div className="theme-grille">
                  {THEMES.map((t) => (
                    <button key={t.id} type="button" onClick={() => choisirTheme(t.id, agent?.id)} className={`theme-carte ${id === t.id ? "theme-carte-actif" : ""}`} aria-pressed={id === t.id}>
                      <span className="theme-apercu" style={{ background: t.apercu }}>
                        {id === t.id && <span className="theme-coche"><Check className="h-3.5 w-3.5" /></span>}
                      </span>
                      <span className="theme-nom">{t.nom}</span>
                      <span className="theme-desc">{t.desc}</span>
                    </button>
                  ))}
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body
      )}
    </>
  );
}
