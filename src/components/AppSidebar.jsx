// src/components/AppSidebar.jsx

import { NavLink } from "react-router-dom";
import { LayoutGroup, motion } from "framer-motion";
import { NAV_ITEMS, GERANT_NAV_ITEMS, CHEF_NAV_ITEMS, ADMIN_RH_NAV_ITEMS } from "@/config/navigation";
import LogoutButton from "@/components/LogoutButton";
import { useCurrentAgent } from "@/context/CurrentAgentContext";
import useMessagesNonLus from "@/hooks/useMessagesNonLus";
import useFeuxVertsEnAttente from "@/hooks/useFeuxVertsEnAttente";
import { prefetchPath } from "@/lib/pages";
import MenuCategories from "@/components/MenuCategories";

const tabSpring = { type: "spring", stiffness: 300, damping: 30 };

function ListeLiens({ items, badges = {}, compact = false }) {
  return (
    <ul className={compact ? "space-y-1.5" : "space-y-1"}>
      {items.map((item) => (
        <li key={item.key}>
          <NavLink
            to={item.path}
            end={!!item.exact}
            onMouseEnter={() => prefetchPath(item.path)}
            onFocus={() => prefetchPath(item.path)}
            onTouchStart={() => prefetchPath(item.path)}
            className={({ isActive }) =>
              `glass-nav-link w-full ${isActive ? "glass-nav-link-active" : ""} ${compact ? "!px-2.5 !py-2 !rounded-3xl !text-[15px] !font-medium" : ""}`
            }
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <motion.span
                    layoutId="activeTab"
                    className={compact ? "absolute inset-0 rounded-3xl bg-gradient-to-r from-blue-50 to-indigo-50" : "absolute inset-0 rounded-lg bg-blue-50 ring-1 ring-blue-100"}
                    transition={tabSpring}
                    aria-hidden
                  />
                )}
                <span className="relative z-10 flex items-center gap-3 min-w-0">
                  {item.icon ? (
                    compact ? (
                      <span className={`h-10 w-10 shrink-0 rounded-2xl grid place-items-center transition-colors ${isActive ? "bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-lg shadow-blue-600/25" : "bg-slate-100/80 text-slate-500"}`}>
                        <item.icon className="h-[18px] w-[18px]" />
                      </span>
                    ) : (
                      <item.icon className="h-[18px] w-[18px] shrink-0" />
                    )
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

function NavList({ items, badges = {}, compact = false }) {
  return (
    <MenuCategories
      items={items}
      classeListe={compact ? "space-y-1.5" : "space-y-1"}
      classeTitre={compact ? "menu-cat-mobile" : "menu-cat-bureau"}
      rendu={(liste) => <ListeLiens items={liste} badges={badges} compact={compact} />}
    />
  );
}

export default function AppSidebar({ compact = false }) {
  const { isGerant, isChef, isAdminRh } = useCurrentAgent();
  const nonLus = useMessagesNonLus();
  const feux = useFeuxVertsEnAttente();

  return (
    <nav
      aria-label="Navigation latérale"
      style={compact ? { backdropFilter: "none", WebkitBackdropFilter: "none", background: "transparent" } : undefined}
      className={
        `w-full md:w-60 glass-sidebar overflow-y-auto ` +
        (compact ? "!bg-transparent !border-0 !shadow-none !backdrop-blur-none p-0" : "md:h-screen md:sticky md:top-0 px-3 py-4")
      }
    >
      {!compact && (
        <div className="mb-5 px-2">
          <span className="text-lg font-semibold text-slate-900 tracking-tight">
            CarActif CRM
          </span>
          <p className="text-xs glass-muted mt-0.5">Gestion des mandats</p>
        </div>
      )}

      <LayoutGroup id="sidebar-nav">
        <NavList compact={compact} badges={{ messagerie: nonLus, "feux-verts": feux }} items={isAdminRh ? NAV_ITEMS.filter((i) => ["messagerie", "agenda", "contacts", "mon-dossier"].includes(i.key)) : isGerant ? NAV_ITEMS.filter((i) => ["messagerie", "agenda", "estimation", "contacts", "garanties", "mon-dossier"].includes(i.key)) : NAV_ITEMS} />

        {isChef && (
          <div className={compact ? "mt-7" : "mt-6"}>
            <p className={compact ? "px-3 mb-2.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400" : "px-2 mb-2 text-xs font-semibold uppercase tracking-wide text-blue-600/80"}>
              Chef de secteur
            </p>
            <NavList compact={compact} items={CHEF_NAV_ITEMS} />
          </div>
        )}

        {isAdminRh && (
          <div className={compact ? "mt-7" : "mt-6"}>
            <p className={compact ? "px-3 mb-2.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400" : "px-2 mb-2 text-xs font-semibold uppercase tracking-wide text-blue-600/80"}>
              Administratif et RH
            </p>
            <NavList compact={compact} items={ADMIN_RH_NAV_ITEMS} />
          </div>
        )}

        {isGerant && (
          <div className={compact ? "mt-7" : "mt-6"}>
            <p className={compact ? "px-3 mb-2.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400" : "px-2 mb-2 text-xs font-semibold uppercase tracking-wide text-blue-600/80"}>
              Espace gérant
            </p>
            <NavList compact={compact} badges={{ "feux-verts": feux }} items={GERANT_NAV_ITEMS} />
          </div>
        )}
      </LayoutGroup>

      {!compact && (
        <div className="mt-6 pt-4 border-t border-slate-200">
          <LogoutButton />
        </div>
      )}
    </nav>
  );
}
