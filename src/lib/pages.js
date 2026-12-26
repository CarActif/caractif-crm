// src/lib/pages.js
// Chargement à la demande des pages (code splitting) + préchargement.
// Un même loader sert à React.lazy et au préchargement : si la page a déjà été
// préchargée (survol d'un lien, temps libre après le premier affichage), React
// l'affiche immédiatement, sans écran blanc.
import { lazy } from "react";

export const loaders = {
  Dashboard: () => import("@/components/Dashboard"),
  AddVehicle: () => import("@/components/AddVehicle"),
  VehicleList: () => import("@/components/VehicleList"),
  EditVehicle: () => import("@/components/EditVehicle"),
  VehicleDetail: () => import("@/components/VehicleDetail"),
  DefinirMotDePasse: () => import("@/components/DefinirMotDePasse"),
  Facturation: () => import("@/pages/Facturation"),
  Estimation: () => import("@/pages/Estimation"),
  Contact: () => import("@/pages/Contact"),
  ContactCreate: () => import("@/pages/ContactCreate"),
  ContactEdit: () => import("@/pages/ContactEdit"),
  Leads: () => import("@/pages/Leads"),
  Messagerie: () => import("@/pages/Messagerie"),
  Agenda: () => import("@/pages/Agenda"),
  Kpi: () => import("@/pages/Kpi"),
  BilanJour: () => import("@/pages/BilanJour"),
  KpiBilans: () => import("@/pages/KpiBilans"),
  Archive: () => import("@/pages/Archive"),
  FeuxVerts: () => import("@/pages/FeuxVerts"),
  Conformite: () => import("@/pages/Conformite"),
  Garanties: () => import("@/pages/Garanties"),
  Prospection: () => import("@/pages/Prospection"),
  ChefEquipe: () => import("@/pages/ChefEquipe"),
  MesCommerciaux: () => import("@/pages/MesCommerciaux"),
  MonDossier: () => import("@/pages/MonDossier"),
  GerantDashboard: () => import("@/pages/gerant/GerantDashboard"),
  GerantFinance: () => import("@/pages/gerant/GerantFinance"),
  Pilotage: () => import("@/pages/gerant/Pilotage"),
  GerantCommerciaux: () => import("@/pages/gerant/GerantCommerciaux"),
  FicheAgent: () => import("@/pages/gerant/FicheAgent"),
  Parametres: () => import("@/pages/gerant/Parametres"),
  Assistants: () => import("@/pages/gerant/Assistants"),
  GerantObjectifs: () => import("@/pages/gerant/GerantObjectifs"),
  GerantMandats: () => import("@/pages/gerant/GerantMandats"),
  GerantLeads: () => import("@/pages/gerant/GerantLeads"),
  GerantPostes: () => import("@/pages/gerant/GerantPostes"),
  GerantCandidatures: () => import("@/pages/gerant/GerantCandidatures"),
  AdminDashboard: () => import("@/pages/admin/AdminDashboard"),
  AdminEquipe: () => import("@/pages/admin/AdminEquipe"),
  AdminDossiers: () => import("@/pages/admin/AdminDossiers"),
  DossierSalarie: () => import("@/pages/admin/DossierSalarie"),
  AdminIK: () => import("@/pages/admin/AdminIK"),
  AdminAbsences: () => import("@/pages/admin/AdminAbsences"),
  AdminModeles: () => import("@/pages/admin/AdminModeles"),
};

/** Composants paresseux, prêts à être utilisés dans les routes. */
export const P = Object.fromEntries(Object.entries(loaders).map(([name, load]) => [name, lazy(load)]));

const PATH_TO_PAGE = {
  "/dashboard": "Dashboard",
  "/list": "VehicleList",
  "/add": "AddVehicle",
  "/feux-verts": "FeuxVerts",
  "/messagerie": "Messagerie",
  "/facturation": "Facturation",
  "/estimation": "Estimation",
  "/agenda": "Agenda",
  "/bilan": "BilanJour",
  "/kpi": "Kpi",
  "/prospection": "Prospection",
  "/contact": "Contact",
  "/garanties": "Garanties",
  "/leads": "Leads",
  "/mon-dossier": "MonDossier",
  "/equipe": "ChefEquipe",
  "/equipe/commerciaux": "MesCommerciaux",
  "/equipe/bilans": "KpiBilans",
  "/equipe/archive": "Archive",
  "/equipe/conformite": "Conformite",
  "/gerant/conformite": "Conformite",
  "/gerant": "GerantDashboard",
  "/gerant/mandats": "GerantMandats",
  "/gerant/finance": "GerantFinance",
  "/gerant/pilotage": "Pilotage",
  "/gerant/commerciaux": "GerantCommerciaux",
  "/gerant/bilans": "KpiBilans",
  "/gerant/archive": "Archive",
  "/gerant/objectifs": "GerantObjectifs",
  "/gerant/leads": "GerantLeads",
  "/gerant/postes": "GerantPostes",
  "/gerant/parametres": "Parametres",
  "/gerant/assistants": "Assistants",
  "/gerant/candidatures": "GerantCandidatures",
  "/admin": "AdminDashboard",
  "/admin/dossiers": "AdminDossiers",
  "/admin/ik": "AdminIK",
  "/admin/absences": "AdminAbsences",
  "/admin/postes": "GerantPostes",
  "/admin/candidatures": "GerantCandidatures",
  "/admin/equipe": "AdminEquipe",
  "/admin/modeles": "AdminModeles",
};

const lancees = new Set();

/** Précharge la page associée à un chemin de menu (sans effet si inconnu ou déjà lancé). */
export function prefetchPath(path) {
  const name = PATH_TO_PAGE[path];
  if (!name || lancees.has(name)) return;
  lancees.add(name);
  loaders[name]().catch(() => lancees.delete(name));
}

/** Précharge les pages les plus utilisées quand le navigateur est au repos. */
export function prefetchPagesFrequentes() {
  const liste = ["/dashboard", "/list", "/messagerie", "/agenda", "/contact", "/facturation", "/leads", "/kpi", "/garanties"];
  const run = () => liste.forEach((p, i) => setTimeout(() => prefetchPath(p), i * 150));
  if (typeof window !== "undefined" && "requestIdleCallback" in window) window.requestIdleCallback(run, { timeout: 4000 });
  else setTimeout(run, 2000);
}
