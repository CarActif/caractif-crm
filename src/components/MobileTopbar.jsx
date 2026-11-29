import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import AppSidebar from "@/components/AppSidebar";
import LogoutButton from "@/components/LogoutButton";

export default function MobileTopbar() {
  const [open, setOpen] = useState(false);
  const location = useLocation();

  // Le menu se referme dès qu'on a choisi une page, ou avec la touche Échap.
  useEffect(() => { setOpen(false); }, [location.pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  // Hauteur de la barre : utilisée par les barres collantes des formulaires.
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const apply = () => document.documentElement.style.setProperty("--topbar-h", mq.matches ? "calc(3rem + env(safe-area-inset-top))" : "0px");
    apply();
    mq.addEventListener("change", apply);
    return () => { mq.removeEventListener("change", apply); document.documentElement.style.removeProperty("--topbar-h"); };
  }, []);

  return (
    <>
      <div
        className="md:hidden sticky top-0 z-40 flex items-center gap-2 glass-topbar px-3 min-h-[3rem]"
        style={{ paddingTop: "env(safe-area-inset-top)" }}
      >
        <button
          aria-label="Ouvrir la navigation"
          onClick={() => setOpen(true)}
          className="glass-btn-secondary px-3 py-1 text-base min-w-[44px]"
        >
          ☰
        </button>
        <div className="font-semibold text-slate-800 truncate">CarActif CRM</div>
      </div>
      {open && (
        <div
          className="md:hidden fixed inset-0 z-50 bg-slate-900/30 backdrop-blur-sm transition-all duration-300"
          onClick={() => setOpen(false)}
        >
          <div
            className="absolute left-0 top-0 bottom-0 w-80 max-w-[86vw] h-full overflow-y-auto overscroll-contain glass-sidebar p-3 shadow-glass"
            style={{ paddingTop: "calc(0.75rem + env(safe-area-inset-top))", paddingBottom: "calc(0.75rem + env(safe-area-inset-bottom))" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-2">
              <div className="font-medium text-slate-800">Navigation</div>
              <button
                aria-label="Fermer"
                onClick={() => setOpen(false)}
                className="glass-btn-secondary px-3 py-1 min-w-[44px]"
              >
                ✕
              </button>
            </div>
            <AppSidebar compact />
            <div className="mt-4 pt-4 border-t border-white/40">
              <LogoutButton />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
