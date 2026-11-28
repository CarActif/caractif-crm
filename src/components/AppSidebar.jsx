// src/components/AppSidebar.jsx

import { NavLink } from "react-router-dom";
import { LayoutGroup, motion } from "framer-motion";
import { NAV_ITEMS, GERANT_NAV_ITEMS, CHEF_NAV_ITEMS, ADMIN_RH_NAV_ITEMS } from "@/config/navigation";
import LogoutButton from "@/components/LogoutButton";
import { useCurrentAgent } from "@/context/CurrentAgentContext";
import useMessagesNonLus from "@/hooks/useMessagesNonLus";

const tabSpring = { type: "spring", stiffness: 300, damping: 30 };

function NavList({ items, badges = {} }) {
  return (
    <ul className="space-y-1">
      {items.map((item) => (
        <li key={item.key}>
          <NavLink
            to={item.path}
            end={!!item.exact}
            className={({ isActive }) =>
              `glass-nav-link w-full ${isActive ? "glass-nav-link-active" : ""}`
            }
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <motion.span
                    layoutId="activeTab"
                    className="absolute inset-0 rounded-lg bg-white/30 backdrop-blur-md border border-white/20 shadow-lg"
                    transition={tabSpring}
                    aria-hidden
                  />
                )}
                <span className="relative z-10 flex items-center gap-3 min-w-0">
                  {item.icon ? (
                    <item.icon className="h-4 w-4 shrink-0" />
                  ) : null}
                  <span className="truncate">{item.label}</span>
                  {badges[item.key] > 0 && (
                    <span className="ml-auto shrink-0 min-w-5 h-5 px-1.5 rounded-full bg-blue-600 text-white text-xs font-semibold flex items-center justify-center">
                      {badges[item.key] > 99 ? "99+" : badges[item.key]}
                    </span>
                  )}
                </span>
              </>
            )}
          </NavLink>
        </li>
      ))}
    </ul>
  );
}

export default function AppSidebar({ compact = false }) {
  const { isGerant, isChef, isAdminRh } = useCurrentAgent();
  const nonLus = useMessagesNonLus();

  return (
    <nav
      aria-label="Navigation latérale"
      className={
        `w-full md:w-64 glass-sidebar overflow-y-auto ` +
        (compact ? "h-full p-3" : "md:h-screen md:sticky md:top-0 p-4")
      }
    >
      <div className="mb-6 px-2">
        <span className="text-lg font-semibold text-slate-900 tracking-tight">
          CarActif CRM
        </span>
        <p className="text-xs glass-muted mt-0.5">Gestion des mandats</p>
      </div>

      <LayoutGroup id="sidebar-nav">
        <NavList badges={{ messagerie: nonLus }} items={isAdminRh ? NAV_ITEMS.filter((i) => ["messagerie", "agenda", "contacts", "mon-dossier"].includes(i.key)) : isGerant ? NAV_ITEMS.filter((i) => ["messagerie", "agenda", "estimation", "contacts", "garanties", "mon-dossier"].includes(i.key)) : NAV_ITEMS} />

        {isChef && (
          <div className="mt-6">
            <p className="px-2 mb-2 text-xs font-semibold uppercase tracking-wide text-blue-600/80">
              Chef de secteur
            </p>
            <NavList items={CHEF_NAV_ITEMS} />
          </div>
        )}

        {isAdminRh && (
          <div className="mt-6">
            <p className="px-2 mb-2 text-xs font-semibold uppercase tracking-wide text-blue-600/80">
              Administratif et RH
            </p>
            <NavList items={ADMIN_RH_NAV_ITEMS} />
          </div>
        )}

        {isGerant && (
          <div className="mt-6">
            <p className="px-2 mb-2 text-xs font-semibold uppercase tracking-wide text-blue-600/80">
              Espace gérant
            </p>
            <NavList items={GERANT_NAV_ITEMS} />
          </div>
        )}
      </LayoutGroup>

      <div className="mt-6 pt-4 border-t border-white/40">
        <LogoutButton />
      </div>
    </nav>
  );
}
