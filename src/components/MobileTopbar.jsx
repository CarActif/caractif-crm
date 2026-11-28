import { useState } from "react";
import AppSidebar from "@/components/AppSidebar";
import LogoutButton from "@/components/LogoutButton";

export default function MobileTopbar() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <div className="md:hidden flex items-center gap-2 glass-topbar px-3 h-12">
        <button
          aria-label="Ouvrir la navigation"
          onClick={() => setOpen(true)}
          className="glass-btn-secondary px-2 py-1 text-base"
        >
          ☰
        </button>
        <div className="font-semibold text-slate-800">CarActif CRM</div>
      </div>
      {open && (
        <div
          className="md:hidden fixed inset-0 z-50 bg-slate-900/30 backdrop-blur-sm transition-all duration-300"
          onClick={() => setOpen(false)}
        >
          <div
            className="absolute left-0 top-0 bottom-0 w-80 h-full glass-sidebar p-3 shadow-glass"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-2">
              <div className="font-medium text-slate-800">Navigation</div>
              <button
                aria-label="Fermer"
                onClick={() => setOpen(false)}
                className="glass-btn-secondary px-2 py-1"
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
