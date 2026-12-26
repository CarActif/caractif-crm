// Menu latéral bureau : barre fine d'icônes qui s'ouvre en menu complet (la page se décale).
import { useEffect, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { ChevronsLeft, ChevronsRight, LogOut } from "lucide-react";
import { NAV_ITEMS, GERANT_NAV_ITEMS, CHEF_NAV_ITEMS, ADMIN_RH_NAV_ITEMS } from "@/config/navigation";
import { useCurrentAgent } from "@/context/CurrentAgentContext";
import useMessagesNonLus from "@/hooks/useMessagesNonLus";
import useFeuxVertsEnAttente from "@/hooks/useFeuxVertsEnAttente";
import { prefetchPath } from "@/lib/pages";
import { supabase } from "@/supabaseClient";
import ThemePicker from "@/components/ThemePicker";
import MenuCategories from "@/components/MenuCategories";

const LARGEUR_FERME = 76;
const LARGEUR_OUVERT = 252;
const CLE = "caractif.menu.ouvert";

function lireEtat() {
  try { return window.localStorage.getItem(CLE) === "1"; } catch { return false; }
}

function Lien({ item, ouvert, badge }) {
  return (
    <NavLink
      to={item.path}
      end={!!item.exact}
      title={ouvert ? undefined : item.label}
      aria-label={item.label}
      onMouseEnter={() => prefetchPath(item.path)}
      onFocus={() => prefetchPath(item.path)}
      className={({ isActive }) => `rail-link ${isActive ? "rail-link-active" : ""} ${ouvert ? "" : "rail-link-ferme"}`}
    >
      <span className="rail-icone">
        {item.icon ? <item.icon className="h-[19px] w-[19px]" strokeWidth={1.9} /> : null}
        {!ouvert && badge > 0 && <span className="rail-point" />}
      </span>
      {ouvert && (
        <>
          <span className="truncate">{item.label}</span>
          {badge > 0 && <span className="rail-badge">{badge > 99 ? "99+" : badge}</span>}
        </>
      )}
    </NavLink>
  );
}

function Groupe({ titre, items, ouvert, badges }) {
  return (
    <div className="mt-5">
      {ouvert && <p className="rail-titre">{titre}</p>}
      <MenuCategories
        items={items}
        replie={!ouvert}
        rendu={(liste) => liste.map((it) => <Lien key={it.key} item={it} ouvert={ouvert} badge={badges?.[it.key]} />)}
      />
    </div>
  );
}

export default function SideRail() {
  const [ouvert, setOuvert] = useState(lireEtat);
  const navigate = useNavigate();
  const { agent, isGerant, isChef, isAdminRh } = useCurrentAgent();
  const nonLus = useMessagesNonLus();
  const feux = useFeuxVertsEnAttente();

  useEffect(() => {
    try { window.localStorage.setItem(CLE, ouvert ? "1" : "0"); } catch { /* ignoré */ }
  }, [ouvert]);

  const principal = isAdminRh
    ? NAV_ITEMS.filter((i) => ["messagerie", "agenda", "contacts", "mon-dossier"].includes(i.key))
    : isGerant
      ? NAV_ITEMS.filter((i) => ["messagerie", "agenda", "estimation", "contacts", "garanties", "mon-dossier"].includes(i.key))
      : NAV_ITEMS;

  const deconnexion = async () => {
    try { await supabase.auth.signOut(); } catch { /* ignoré */ }
    navigate("/", { replace: true });
  };

  const nom = agent ? `${agent.prenom || ""} ${agent.nom || ""}`.trim() : "";
  const initiales = agent ? `${(agent.prenom || "?")[0]}${(agent.nom || "")[0] || ""}`.toUpperCase() : "";
  const badges = { messagerie: nonLus, "feux-verts": feux };

  return (
    <motion.nav
      aria-label="Navigation latérale"
      initial={false}
      animate={{ width: ouvert ? LARGEUR_OUVERT : LARGEUR_FERME }}
      transition={{ type: "spring", stiffness: 380, damping: 38 }}
      className="rail h-screen sticky top-0 flex flex-col shrink-0"
    >
      <div className={`flex items-center ${ouvert ? "justify-between px-4" : "justify-center"} h-16 shrink-0`}>
        <button type="button" onClick={() => setOuvert((v) => !v)} className="rail-logo" aria-label={ouvert ? "Réduire le menu" : "Ouvrir le menu"} title={ouvert ? "Réduire le menu" : "Ouvrir le menu"}>
          C
        </button>
        {ouvert && (
          <>
            <span className="font-semibold text-slate-900 tracking-tight mr-auto ml-3">CarActif</span>
            <button type="button" onClick={() => setOuvert(false)} className="rail-toggle" aria-label="Réduire le menu">
              <ChevronsLeft className="h-4 w-4" />
            </button>
          </>
        )}
      </div>

      <div className="flex-1 overflow-y-auto overflow-x-hidden pl-3 pr-0 py-3 no-scrollbar">
        <MenuCategories
          items={principal}
          replie={!ouvert}
          rendu={(liste) => liste.map((it) => <Lien key={it.key} item={it} ouvert={ouvert} badge={badges[it.key]} />)}
        />
        {isChef && <Groupe titre="Chef de secteur" items={CHEF_NAV_ITEMS} ouvert={ouvert} />}
        {isAdminRh && <Groupe titre="Administratif et RH" items={ADMIN_RH_NAV_ITEMS} ouvert={ouvert} />}
        {isGerant && <Groupe titre="Espace gérant" items={GERANT_NAV_ITEMS} ouvert={ouvert} badges={badges} />}
      </div>

      <div className={`shrink-0 border-t border-slate-300/40 p-3 flex items-center ${ouvert ? "gap-3" : "flex-col gap-2"}`}>
        {agent?.photo_url ? (
          <img src={agent.photo_url} alt="" className="h-10 w-10 rounded-full object-cover shrink-0" />
        ) : (
          <span className="h-10 w-10 shrink-0 rounded-full grid place-items-center bg-gradient-to-br from-blue-500 to-indigo-600 text-white text-sm font-semibold">{initiales || "·"}</span>
        )}
        {ouvert && <span className="min-w-0 flex-1 truncate text-sm font-medium text-slate-800">{nom || "Mon compte"}</span>}
        <ThemePicker />
        <button type="button" onClick={deconnexion} className="rail-toggle" aria-label="Déconnexion" title="Déconnexion">
          <LogOut className="h-4 w-4" />
        </button>
        {!ouvert && (
          <button type="button" onClick={() => setOuvert(true)} className="rail-toggle" aria-label="Ouvrir le menu" title="Ouvrir le menu">
            <ChevronsRight className="h-4 w-4" />
          </button>
        )}
      </div>
    </motion.nav>
  );
}
