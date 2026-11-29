
import FacturationPage from "./pages/Facturation";
import Estimation from "./pages/Estimation";
import ContactPage from "./pages/Contact";
import ContactCreatePage from "./pages/ContactCreate";
import ContactEditPage from "./pages/ContactEdit";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";

import Login from "./components/Login";
import Dashboard from "./components/Dashboard";
import AddVehicle from "./components/AddVehicle";
import VehicleList from "./components/VehicleList";
import EditVehicle from "./components/EditVehicle";
import VehicleDetail from "./components/VehicleDetail";
import AppSidebar from "./components/AppSidebar";
import MobileTopbar from "./components/MobileTopbar";
import { glassFadeUp } from "./components/ui/GlassMotion";
import ProtectedRoute from "./components/ProtectedRoute";
import { CurrentAgentProvider } from "./context/CurrentAgentContext";
import GerantDashboard from "./pages/gerant/GerantDashboard";
import GerantFinance from "./pages/gerant/GerantFinance";
import GerantCommerciaux from "./pages/gerant/GerantCommerciaux";
import AdminDashboard from "./pages/admin/AdminDashboard";
import AdminEquipe from "./pages/admin/AdminEquipe";
import AdminDossiers from "./pages/admin/AdminDossiers";
import DossierSalarie from "./pages/admin/DossierSalarie";
import AdminIK from "./pages/admin/AdminIK";
import AdminAbsences from "./pages/admin/AdminAbsences";
import AdminModeles from "./pages/admin/AdminModeles";
import MonDossier from "./pages/MonDossier";
import { useCurrentAgent } from "@/context/CurrentAgentContext";
import FicheAgent from "./pages/gerant/FicheAgent";
import Parametres from "./pages/gerant/Parametres";
import GerantObjectifs from "./pages/gerant/GerantObjectifs";
import GerantMandats from "./pages/gerant/GerantMandats";
import GerantLeads from "./pages/gerant/GerantLeads";
import GerantPostes from "./pages/gerant/GerantPostes";
import GerantCandidatures from "./pages/gerant/GerantCandidatures";
import Leads from "./pages/Leads";
import ChefEquipe from "./pages/ChefEquipe";
import MesCommerciaux from "./pages/MesCommerciaux";
import DefinirMotDePasse from "./components/DefinirMotDePasse";
import Prospection from "./pages/Prospection";
import Kpi from "./pages/Kpi";
import BilanJour from "./pages/BilanJour";
import KpiBilans from "./pages/KpiBilans";
import ArchivePage from "./pages/Archive";
import Garanties from "./pages/Garanties";
import Agenda from "./pages/Agenda";
import Messagerie from "./pages/Messagerie";

/** L'Admin et RH arrive directement dans son espace, les autres sur le dashboard habituel. */
function DashboardParRole() {
  const { isAdminRh } = useCurrentAgent();
  return isAdminRh ? <Navigate to="/admin" replace /> : <Dashboard />;
}

function AppWrapper() {
  const location = useLocation();
  const isLogin = location.pathname === "/" || location.pathname === "/definir-mot-de-passe";

  return (
    <div className="flex min-h-[100svh] liquid-glass-canvas">
      {!isLogin && (
        <aside className="hidden md:block">
          <AppSidebar />
        </aside>
      )}
      <div className="flex-1 flex flex-col min-w-0">
        {!isLogin && <MobileTopbar />}
        <main className={isLogin ? "flex-1" : "flex-1 overflow-y-auto"}>
          <AnimatePresence mode="wait">
            <motion.div
              key={location.pathname}
              initial={glassFadeUp.initial}
              animate={glassFadeUp.animate}
              exit={glassFadeUp.exit}
              transition={glassFadeUp.transition}
              className={isLogin ? "min-h-full" : "min-h-full max-md:px-3.5 max-md:py-3"}
            >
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
                <Route path="/garanties" element={<ProtectedRoute><Garanties /></ProtectedRoute>} />
                <Route path="/prospection" element={<ProtectedRoute><Prospection /></ProtectedRoute>} />
                <Route path="/equipe" element={<ProtectedRoute role="chef"><ChefEquipe /></ProtectedRoute>} />
                <Route path="/equipe/commerciaux" element={<ProtectedRoute role="chef"><MesCommerciaux /></ProtectedRoute>} />
                <Route path="/definir-mot-de-passe" element={<DefinirMotDePasse />} />
                <Route path="/equipe/:id" element={<ProtectedRoute role="chef"><FicheAgent /></ProtectedRoute>} />
                <Route path="/gerant" element={<ProtectedRoute role="gerant"><GerantDashboard /></ProtectedRoute>} />
                <Route path="/gerant/leads" element={<ProtectedRoute role="gerant"><GerantLeads /></ProtectedRoute>} />
                <Route path="/gerant/postes" element={<ProtectedRoute role="gerant"><GerantPostes /></ProtectedRoute>} />
                <Route path="/gerant/candidatures" element={<ProtectedRoute role="gerant"><GerantCandidatures /></ProtectedRoute>} />
                <Route path="/gerant/mandats" element={<ProtectedRoute role="gerant"><GerantMandats /></ProtectedRoute>} />
                <Route path="/gerant/finance" element={<ProtectedRoute role="gerant"><GerantFinance /></ProtectedRoute>} />
                <Route path="/gerant/commerciaux" element={<ProtectedRoute role="gerant"><GerantCommerciaux /></ProtectedRoute>} />
                <Route path="/gerant/equipe/:id" element={<ProtectedRoute role="gerant"><FicheAgent /></ProtectedRoute>} />
                <Route path="/gerant/parametres" element={<ProtectedRoute role="gerant"><Parametres /></ProtectedRoute>} />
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
            </motion.div>
          </AnimatePresence>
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
