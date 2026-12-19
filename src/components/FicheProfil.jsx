// Petite fiche de contact en fenêtre : photo, nom, rôle, téléphone, email, secteur.
import { useEffect } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Phone, Mail, MapPin, X, CalendarDays } from "lucide-react";

export const ROLES_LIBELLE = { commercial: "Commercial", chef_secteur: "Chef de secteur", gerant: "Gérant", admin_rh: "Administratif et RH" };

function Ligne({ icone: Icone, titre, children }) {
  return (
    <div className="fiche-ligne">
      <span className="fiche-icone"><Icone className="h-4 w-4" /></span>
      <span className="min-w-0">
        <span className="fiche-etiquette">{titre}</span>
        <span className="fiche-valeur">{children}</span>
      </span>
    </div>
  );
}

export default function FicheProfil({ agent, onClose }) {
  useEffect(() => {
    if (!agent) return undefined;
    const f = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }, [agent, onClose]);

  const initiales = agent ? `${(agent.prenom || "?")[0]}${(agent.nom || "")[0] || ""}`.toUpperCase() : "";
  const arrivee = agent?.created_at ? new Date(agent.created_at).toLocaleDateString("fr-FR", { dateStyle: "long" }) : null;
  const deps = (agent?.departements ?? []).join(", ");
  const vide = <span className="fiche-vide">Non renseigné</span>;

  return createPortal(
    <AnimatePresence>
      {agent && (
        <motion.div className="theme-fond" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} onClick={onClose}>
          <motion.div
            role="dialog" aria-modal="true" aria-label={`Fiche de ${agent.prenom} ${agent.nom}`}
            className="theme-boite fiche-boite"
            initial={{ opacity: 0, y: 24, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 24, scale: 0.96 }}
            transition={{ type: "spring", stiffness: 380, damping: 34 }}
            onClick={(e) => e.stopPropagation()}
          >
            <button type="button" onClick={onClose} className="theme-fermer fiche-x" aria-label="Fermer"><X className="h-4 w-4" /></button>
            <div className="fiche-tete">
              {agent.photo_url
                ? <img src={agent.photo_url} alt="" className="fiche-photo" />
                : <span className="fiche-photo fiche-initiales">{initiales}</span>}
              <h2 className="fiche-nom">{agent.prenom} {agent.nom}</h2>
              <span className="fiche-role">{ROLES_LIBELLE[agent.role] ?? agent.role}</span>
              {agent.actif === false && <span className="fiche-inactif">Profil archivé</span>}
            </div>

            <div className="fiche-actions">
              {agent.telephone
                ? <a href={`tel:${agent.telephone.replace(/\s/g, "")}`} className="fiche-btn"><Phone className="h-4 w-4" />Appeler</a>
                : <span className="fiche-btn fiche-btn-off"><Phone className="h-4 w-4" />Appeler</span>}
              {agent.email
                ? <a href={`mailto:${agent.email}`} className="fiche-btn"><Mail className="h-4 w-4" />Écrire</a>
                : <span className="fiche-btn fiche-btn-off"><Mail className="h-4 w-4" />Écrire</span>}
            </div>

            <div className="fiche-liste">
              <Ligne icone={Phone} titre="Téléphone">{agent.telephone || vide}</Ligne>
              <Ligne icone={Mail} titre="Email"><span className="break-all">{agent.email || vide}</span></Ligne>
              <Ligne icone={MapPin} titre="Secteur">{[agent.secteur, deps && `Dép. ${deps}`].filter(Boolean).join(" · ") || vide}</Ligne>
              {arrivee && <Ligne icone={CalendarDays} titre="Arrivée">{arrivee}</Ligne>}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
