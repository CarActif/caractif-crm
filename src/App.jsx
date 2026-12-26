
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { Suspense, useEffect } from "react";
import { P, prefetchPagesFrequentes } from "./lib/pages";
import { PageSkeleton } from "./components/ui/Skeleton";

import Login from "./components/Login";
import SideRail from "./components/SideRail";
import Scene from "./components/Scene";
import MobileTopbar from "./components/MobileTopbar";
import ProtectedRoute from "./components/ProtectedRoute";
import { CurrentAgentProvider } from "./context/CurrentAgentContext";
import { useTheme, chargerThemeCompte } from "@/lib/theme";
import { useCurrentAgent } from "@/context/CurrentAgentContext";

const { Dashboard, AddVehicle, VehicleList, EditVehicle, VehicleDetail, DefinirMotDePasse, Estimation, Contact: ContactPage, ContactCreate: ContactCreatePage, ContactEdit: ContactEditPage, Facturation: FacturationPage, Leads, Messagerie, Agenda, Kpi, BilanJour, KpiBilans, Archive: ArchivePage, Conformite, FeuxVerts, Garanties, Prospection, ChefEquipe, MesCommerciaux, MonDossier, GerantDashboard, GerantFinance, Pilotage, GerantCommerciaux, FicheAgent, Parametres, Assistants, GerantObjectifs, GerantMandats, GerantLeads, GerantPostes, GerantCandidatures, AdminDashboard, AdminEquipe, AdminDossiers, DossierSalarie, AdminIK, AdminAbsences, AdminModeles } = P;

/** L'Admin et RH arrive directement dans son espace, les autres sur le dashboard habituel. */
function DashboardParRole() {
  const { isAdminRh } = useCurrentAgent();
  return isAdminRh ? <Navigate to="/admin" replace /> : <Dashboard />;
}

function AppWrapper() {
  const location = useLocation();
  const { agent } = useCurrentAgent();
  const { theme } = useTheme();
  useEffect(() => { chargerThemeCompte(agent?.id); }, [agent?.id]);
  const isLogin = location.pathname === "/" || location.pathname === "/definir-mot-de-passe";
  useEffect(() => { prefetchPagesFrequentes(); }, []);

  return (
    <div className={`flex min-h-[100svh] liquid-glass-canvas ${isLogin ? "" : `app-shell ${theme.sombre ? "sombre" : "clair"}`}`}>
      {!isLogin && <Scene />}
      {!isLogin && (
        <aside className="hidden md:block">
          <SideRail />
        </aside>
      )}
      <div className={`flex-1 flex flex-col min-w-0 ${isLogin ? "" : "panel"}`}>
        {!isLogin && <MobileTopbar />}
        <main className={isLogin ? "flex-1" : "flex-1 overflow-y-auto app-main"}>
          <div
            key={location.pathname}
            className={`page-enter ${isLogin ? "min-h-full" : "min-h-full max-md:px-3.5 max-md:py-3"}`}
          >
            <Suspense fallback={isLogin ? null : <PageSkeleton />}>
              <Routes location={location}>
                <Route path="/" element={<Login />} />
                <Route path="/dashboard" element={<ProtectedRoute><DashboardParRole /></ProtectedRoute>} />
                <Route path="/add" element={<ProtectedRoute><AddVehicle /></ProtectedRoute>} />
                <Route path="/list" element={<ProtectedRoute><VehicleList /></ProtectedRoute>} />
                <Route path="/edit/:id" element={<ProtectedRoute><EditVehicle /></ProtectedRoute>} />
                <Route path="/detail/:id" element={<ProtectedRoute><VehicleDetail /></ProtectedRoute>} />
                <Route path="/facturation" element={<ProtectedRoute><FacturationPage /></ProtectedRoute>} />
                <Route path="/estimation" element={<ProtectedRoute><Estimation /></ProtectedRoute>} />
                <Route path="/contact" element={<ProtectedRoute><ContactPage /></ProtectedRoute>} />
                <Route path="/contact/create" element={<ProtectedRoute><ContactCreatePage /></ProtectedRoute>} />
                <Route path="/contact/edit/:id" element={<ProtectedRoute><ContactEditPage /></ProtectedRoute>} />
                <Route path="/leads" element={<ProtectedRoute><Leads /></ProtectedRoute>} />
                <Route path="/messagerie" element={<ProtectedRoute><Messagerie /></ProtectedRoute>} />
                <Route path="/agenda" element={<ProtectedRoute><Agenda /></ProtectedRoute>} />
                <Route path="/kpi" element={<ProtectedRoute><Kpi /></ProtectedRoute>} />
                <Route path="/bilan" element={<ProtectedRoute><BilanJour /></ProtectedRoute>} />
                <Route path="/equipe/bilans" element={<ProtectedRoute role="chef"><KpiBilans /></ProtectedRoute>} />
                <Route path="/gerant/bilans" element={<ProtectedRoute role="gerant"><KpiBilans /></ProtectedRoute>} />
                <Route path="/equipe/archive" element={<ProtectedRoute role="chef"><ArchivePage /></ProtectedRoute>} />
                <Route path="/gerant/archive" element={<ProtectedRoute role="gerant"><ArchivePage /></ProtectedRoute>} />
                <Route path="/equipe/conformite" element={<ProtectedRoute role="chef"><Conformite /></ProtectedRoute>} />
                <Route path="/gerant/conformite" element={<ProtectedRoute role="gerant"><Conformite /></ProtectedRoute>} />
                <Route path="/feux-verts" element={<ProtectedRoute><FeuxVerts /></ProtectedRoute>} />
                <Route path="/garanties" element={<ProtectedRoute><Garanties /></ProtectedRoute>} />
                <Route path="/prospection" element={<ProtectedRoute><Prospection /></ProtectedRoute>} />
                <Route path="/equipe" element={<ProtectedRoute role="chef"><ChefEquipe /></ProtectedRoute>} />
                <Route path="/equipe/annuaire" element={<ProtectedRoute role="chef"><AdminEquipe /></ProtectedRoute>} />
                <Route path="/equipe/commerciaux" element={<ProtectedRoute role="chef"><MesCommerciaux /></ProtectedRoute>} />
                <Route path="/definir-mot-de-passe" element={<DefinirMotDePasse />} />
                <Route path="/equipe/:id" element={<ProtectedRoute role="chef"><FicheAgent /></ProtectedRoute>} />
                <Route path="/gerant" element={<ProtectedRoute role="gerant"><GerantDashboard /></ProtectedRoute>} />
                <Route path="/gerant/leads" element={<ProtectedRoute role="gerant"><GerantLeads /></ProtectedRoute>} />
                <Route path="/gerant/postes" element={<ProtectedRoute role="gerant"><GerantPostes /></ProtectedRoute>} />
                <Route path="/gerant/candidatures" element={<ProtectedRoute role="gerant"><GerantCandidatures /></ProtectedRoute>} />
                <Route path="/gerant/mandats" element={<ProtectedRoute role="gerant"><GerantMandats /></ProtectedRoute>} />
                <Route path="/gerant/finance" element={<ProtectedRoute role="gerant"><GerantFinance /></ProtectedRoute>} />
                <Route path="/gerant/pilotage" element={<ProtectedRoute role="gerant"><Pilotage /></ProtectedRoute>} />
                <Route path="/gerant/commerciaux" element={<ProtectedRoute role="gerant"><GerantCommerciaux /></ProtectedRoute>} />
                <Route path="/gerant/equipe/:id" element={<ProtectedRoute role="gerant"><FicheAgent /></ProtectedRoute>} />
                <Route path="/gerant/parametres" element={<ProtectedRoute role="gerant"><Parametres /></ProtectedRoute>} />
                <Route path="/gerant/assistants" element={<ProtectedRoute role="gerant"><Assistants /></ProtectedRoute>} />
                <Route path="/gerant/objectifs" element={<ProtectedRoute role="gerant"><GerantObjectifs /></ProtectedRoute>} />
                <Route path="/admin" element={<ProtectedRoute role="rh"><AdminDashboard /></ProtectedRoute>} />
                <Route path="/admin/postes" element={<ProtectedRoute role="rh"><GerantPostes /></ProtectedRoute>} />
                <Route path="/admin/candidatures" element={<ProtectedRoute role="rh"><GerantCandidatures /></ProtectedRoute>} />
                <Route path="/admin/dossiers" element={<ProtectedRoute role="rh"><AdminDossiers /></ProtectedRoute>} />
                <Route path="/admin/dossiers/:id" element={<ProtectedRoute role="rh"><DossierSalarie /></ProtectedRoute>} />
                <Route path="/admin/ik" element={<ProtectedRoute role="rh"><AdminIK /></ProtectedRoute>} />
                <Route path="/admin/absences" element={<ProtectedRoute role="rh"><AdminAbsences /></ProtectedRoute>} />
                <Route path="/admin/modeles" element={<ProtectedRoute role="rh"><AdminModeles /></ProtectedRoute>} />
                <Route path="/mon-dossier" element={<ProtectedRoute><MonDossier /></ProtectedRoute>} />
                <Route path="/admin/equipe" element={<ProtectedRoute role="rh"><AdminEquipe /></ProtectedRoute>} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          </div>
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <CurrentAgentProvider>
        <AppWrapper />
      </CurrentAgentProvider>
    </BrowserRouter>
  );
}
