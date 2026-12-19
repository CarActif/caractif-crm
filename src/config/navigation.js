// src/config/navigation.js

import { MessageSquare, Home, List, Kanban, PlusCircle, Receipt, ShieldCheck, Target, Users, Car, Inbox, Briefcase, FileUser, Settings, ClipboardCheck, BarChart3, Archive, Shield, UserCog, CalendarDays, Calculator, Contact, PhoneCall, LayoutDashboard, Bot } from "lucide-react";

export const NAV_ITEMS = [
  { key: "dashboard",   label: "Dashboard",     path: "/dashboard",   icon: Home, exact: true },
  { key: "mandats",     label: "Pipeline de vente", path: "/list", icon: Kanban },
  { key: "messagerie", label: "Messagerie", path: "/messagerie", icon: MessageSquare },
  { key: "addvehicle",  label: "Ajouter véhicule", path: "/add",     icon: PlusCircle },
  { key: "facturation", label: "Mes commissions",   path: "/facturation", icon: Receipt },
  { key: "estimation", label: "Estimation", path: "/estimation", icon: Calculator },
  { key: "agenda", label: "Agenda", path: "/agenda", icon: CalendarDays },
  { key: "bilan", label: "Bilan du jour", path: "/bilan", icon: ClipboardCheck },
  { key: "kpi", label: "Mes KPI", path: "/kpi", icon: Target },
  { key: "prospection", label: "Prospection et relances", path: "/prospection", icon: PhoneCall },
  { key: "contacts", label: "Contacts", path: "/contact", icon: Contact },
  { key: "garanties", label: "Garanties", path: "/garanties", icon: Shield },
  { key: "leads", label: "Demandes du site", path: "/leads", icon: Inbox },
  { key: "mon-dossier", label: "Mon dossier RH", path: "/mon-dossier", icon: FileUser },
];

/** Visible pour les chefs de secteur (et le gérant). */
export const CHEF_NAV_ITEMS = [
  { key: "chef-equipe", label: "Vue d'ensemble", path: "/equipe", icon: LayoutDashboard, exact: true },
  { key: "chef-commerciaux", label: "Mes commerciaux", path: "/equipe/commerciaux", icon: Users },
  { key: "chef-annuaire", label: "Annuaire de l'équipe", path: "/equipe/annuaire", icon: Contact },
  { key: "chef-bilans", label: "Bilans et KPI", path: "/equipe/bilans", icon: BarChart3 },
  { key: "chef-archive", label: "Archive", path: "/equipe/archive", icon: Archive },
];

/** Visible uniquement pour les agents dont le rôle est "gerant". */
export const GERANT_NAV_ITEMS = [
  { key: "gerant-dashboard", label: "Vue d'ensemble", path: "/gerant", icon: ShieldCheck, exact: true },
  { key: "gerant-mandats",  label: "Tous les mandats", path: "/gerant/mandats", icon: Car },
  { key: "gerant-finance",   label: "Suivi financier", path: "/gerant/finance", icon: Receipt },
  { key: "gerant-commerciaux", label: "Commerciaux", path: "/gerant/commerciaux", icon: Users },
  { key: "gerant-bilans", label: "Bilans et KPI", path: "/gerant/bilans", icon: BarChart3 },
  { key: "gerant-archive", label: "Archive", path: "/gerant/archive", icon: Archive },
  { key: "gerant-objectifs", label: "Objectifs", path: "/gerant/objectifs", icon: Target },
  { key: "gerant-leads", label: "Demandes du site", path: "/gerant/leads", icon: Inbox },
  { key: "gerant-postes", label: "Postes à pourvoir", path: "/gerant/postes", icon: Briefcase },
  { key: "gerant-assistants", label: "Assistants", path: "/gerant/assistants", icon: Bot },
  { key: "gerant-parametres", label: "Paramètres", path: "/gerant/parametres", icon: Settings },
  { key: "gerant-annuaire", label: "Annuaire de l'équipe", path: "/admin/equipe", icon: Contact },
  { key: "gerant-admin-rh", label: "Espace Admin et RH", path: "/admin", icon: UserCog },
  { key: "gerant-candidatures", label: "Candidatures", path: "/gerant/candidatures", icon: FileUser },
];

/** Espace Administratif et RH : rôle "admin_rh" (et accessible au gérant). */
export const ADMIN_RH_NAV_ITEMS = [
  { key: "admin-dashboard", label: "Vue d'ensemble", path: "/admin", icon: UserCog, exact: true },
  { key: "admin-dossiers", label: "Dossiers salariés", path: "/admin/dossiers", icon: FileUser },
  { key: "admin-ik", label: "Indemnités km", path: "/admin/ik", icon: Receipt },
  { key: "admin-absences", label: "Congés et absences", path: "/admin/absences", icon: ClipboardCheck },
  { key: "admin-postes", label: "Postes à pourvoir", path: "/admin/postes", icon: Briefcase },
  { key: "admin-candidatures", label: "Candidatures", path: "/admin/candidatures", icon: FileUser },
  { key: "admin-equipe", label: "Équipe", path: "/admin/equipe", icon: Users },
  { key: "admin-modeles", label: "Modèles et obligations", path: "/admin/modeles", icon: Archive },
];
