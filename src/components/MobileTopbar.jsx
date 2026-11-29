import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import AppSidebar from "@/components/AppSidebar";
import { useCurrentAgent } from "@/context/CurrentAgentContext";
import { supabase } from "@/supabaseClient";
import { useNavigate } from "react-router-dom";

const ROLE = { gerant: "Gérant", chef: "Chef de secteur", admin_rh: "Administratif et RH" };

function Marque({ taille = 36 }) {
  return (
    <span
      className="grid place-items-center shrink-0 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white font-bold shadow-md shadow-blue-600/30"
      style={{ width: taille, height: taille, fontSize: taille * 0.45 }}
      aria-hidden
    >
      C
    </span>
  );
}

export default function MobileTopbar() {
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { agent, isGerant, isChef, isAdminRh } = useCurrentAgent();

  // Le menu se referme dès qu'on a choisi une page, ou avec la touche Échap.
  useEffect(() => { setOpen(false); }, [location.pathname]);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, [open]);

  // Hauteur de la barre : utilisée par les barres collantes des formulaires.
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const apply = () => document.documentElement.style.setProperty("--topbar-h", mq.matches ? "calc(3rem + env(safe-area-inset-top))" : "0px");
    apply();
    mq.addEventListener("change", apply);
    return () => { mq.removeEventListener("change", apply); document.documentElement.style.removeProperty("--topbar-h"); };
  }, []);

  const deconnexion = async () => {
    try { await supabase.auth.signOut(); } catch {}
    navigate("/", { replace: true });
  };

  const nom = agent ? `${agent.prenom || ""} ${agent.nom || ""}`.trim() : "";
  const initiales = agent ? `${(agent.prenom || "?")[0]}${(agent.nom || "")[0] || ""}`.toUpperCase() : "";
  const role = isGerant ? ROLE.gerant : isAdminRh ? ROLE.admin_rh : isChef ? ROLE.chef : "Commercial";

  return (
    <>
      <div
        className="md:hidden sticky top-0 z-40 flex items-center gap-3 glass-topbar px-3 min-h-[3rem]"
        style={{ paddingTop: "env(safe-area-inset-top)" }}
      >
        <button
          type="button"
          aria-label="Ouvrir la navigation"
          aria-expanded={open}
          onClick={() => setOpen(true)}
          className="h-11 w-11 shrink-0 rounded-xl bg-white/80 ring-1 ring-slate-200/70 shadow-sm grid place-items-center text-slate-700 active:bg-white"
        >
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
            <path d="M3 6h14M3 10h14M3 14h9" />
          </svg>
        </button>
        <Marque taille={28} />
        <div className="font-semibold text-slate-900 tracking-tight truncate">CarActif CRM</div>
      </div>

      <AnimatePresence>
        {open && (
          <motion.div
            className="md:hidden fixed inset-0 z-50 bg-slate-900/40"
            style={{ WebkitBackdropFilter: "blur(4px)", backdropFilter: "blur(4px)" }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setOpen(false)}
          >
            <motion.aside
              role="dialog"
              aria-modal="true"
              aria-label="Navigation"
              className="absolute left-0 top-0 bottom-0 w-[20rem] max-w-[86vw] flex flex-col bg-white rounded-r-3xl shadow-2xl"
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", stiffness: 380, damping: 38 }}
              onClick={(e) => e.stopPropagation()}
              style={{ paddingTop: "env(safe-area-inset-top)", paddingBottom: "env(safe-area-inset-bottom)" }}
            >
              <div className="flex items-center gap-3 px-4 pt-4 pb-3">
                <Marque taille={40} />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-slate-900 leading-tight tracking-tight">CarActif CRM</p>
                  <p className="text-xs text-slate-500 leading-tight mt-0.5">Gestion des mandats</p>
                </div>
                <button
                  type="button"
                  aria-label="Fermer"
                  onClick={() => setOpen(false)}
                  className="h-11 w-11 shrink-0 rounded-xl bg-slate-100 text-slate-600 grid place-items-center active:bg-slate-200"
                >
                  <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
                    <path d="M4 4l10 10M14 4L4 14" />
                  </svg>
                </button>
              </div>

              <div className="flex-1 overflow-y-auto overscroll-contain px-3 pb-3">
                <AppSidebar compact />
              </div>

              <div className="border-t border-slate-200/70 p-3 space-y-2">
                {agent && (
                  <div className="flex items-center gap-3 rounded-2xl bg-slate-50 px-3 py-2.5">
                    <span className="h-10 w-10 shrink-0 rounded-full bg-gradient-to-br from-slate-700 to-slate-900 text-white text-sm font-semibold grid place-items-center">{initiales}</span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">{nom}</p>
                      <p className="text-xs text-slate-500 truncate">{role}</p>
                    </div>
                  </div>
                )}
                <button
                  type="button"
                  onClick={deconnexion}
                  className="w-full h-12 rounded-2xl text-sm font-medium text-red-600 bg-red-50 ring-1 ring-red-100 flex items-center justify-center gap-2 active:bg-red-100"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9" />
                  </svg>
                  Déconnexion
                </button>
              </div>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
