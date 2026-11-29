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
      className="grid place-items-center shrink-0 rounded-[30%] bg-gradient-to-br from-blue-500 to-indigo-600 text-white font-bold shadow-md shadow-blue-600/30"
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
    const apply = () => document.documentElement.style.setProperty("--topbar-h", mq.matches ? "calc(3.75rem + env(safe-area-inset-top))" : "0px");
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
        className="md:hidden sticky z-40 mx-2.5 flex items-center gap-3 glass-topbar px-3 min-h-[3rem]"
        style={{ top: "calc(env(safe-area-inset-top) + 0.5rem)", marginTop: "calc(env(safe-area-inset-top) + 0.5rem)" }}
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
              className="absolute left-2.5 top-2.5 bottom-2.5 w-[19.5rem] max-w-[calc(100vw-3.5rem)] flex flex-col bg-white rounded-[28px] shadow-[0_24px_60px_-12px_rgba(15,23,42,0.35)] overflow-hidden"
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", stiffness: 380, damping: 38 }}
              onClick={(e) => e.stopPropagation()}
              style={{ marginTop: "env(safe-area-inset-top)", marginBottom: "env(safe-area-inset-bottom)" }}
            >
              <div className="flex items-center gap-3 px-5 pt-6 pb-5">
                <Marque taille={44} />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-slate-900 leading-tight tracking-tight">CarActif CRM</p>
                  <p className="text-xs text-slate-500 leading-tight mt-0.5">Gestion des mandats</p>
                </div>
                <button
                  type="button"
                  aria-label="Fermer"
                  onClick={() => setOpen(false)}
                  className="h-10 w-10 shrink-0 rounded-full bg-slate-100/80 text-slate-500 grid place-items-center active:bg-slate-200"
                >
                  <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
                    <path d="M4 4l10 10M14 4L4 14" />
                  </svg>
                </button>
              </div>

              <div className="flex-1 overflow-y-auto overscroll-contain px-3.5 pb-4">
                <AppSidebar compact />
              </div>

              <div className="p-4 pt-3 space-y-2.5 bg-gradient-to-t from-slate-50 to-white">
                {agent && (
                  <div className="flex items-center gap-3 rounded-3xl bg-white shadow-sm ring-1 ring-slate-100 px-3.5 py-3">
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
                  className="w-full h-12 rounded-full text-sm font-medium text-slate-600 bg-slate-100/80 flex items-center justify-center gap-2 active:bg-slate-200"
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
