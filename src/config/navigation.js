// src/config/navigation.js

import { MessageSquare, BadgeCheck, Home, List, Kanban, PlusCircle, Receipt, ShieldCheck, Target, Users, Car, Inbox, Briefcase, FileUser, Settings, ClipboardCheck, BarChart3, Archive, Shield, UserCog, CalendarDays, Calculator, Contact, PhoneCall, LayoutDashboard, Bot, Gauge } from "lucide-react";

export const NAV_ITEMS = [
  { key: "dashboard",   label: "Dashboard",     path: "/dashboard",   icon: Home, exact: true },
  { key: "messagerie", label: "Messagerie", path: "/messagerie", icon: MessageSquare },
  { key: "mandats",     label: "Pipeline de vente", path: "/list", icon: Kanban, groupe: "Ventes" },
  { key: "feux-verts", label: "Feu vert mandat", path: "/feux-verts", icon: BadgeCheck, groupe: "Ventes" },
  { key: "addvehicle",  label: "Ajouter véhicule", path: "/add",     icon: PlusCircle, groupe: "Ventes" },
  { key: "estimation", label: "Estimation", path: "/estimation", icon: Calculator, groupe: "Ventes" },
  { key: "garanties", label: "Garanties", path: "/garanties", icon: Shield, groupe: "Ventes" },
  { key: "prospection", label: "Prospection et relances", path: "/prospection", icon: PhoneCall, groupe: "Prospection" },
  { key: "contacts", label: "Contacts", path: "/contact", icon: Contact, groupe: "Prospection" },
  { key: "leads", label: "Demandes du site", path: "/leads", icon: Inbox, groupe: "Prospection" },
  { key: "agenda", label: "Agenda", path: "/agenda", icon: CalendarDays, groupe: "Mon activité" },
  { key: "bilan", label: "Bilan du jour", path: "/bilan", icon: ClipboardCheck, groupe: "Mon activité" },
  { key: "kpi", label: "Mes KPI", path: "/kpi", icon: Target, groupe: "Mon activité" },
  { key: "facturation", label: "Mes commissions",   path: "/facturation", icon: Receipt, groupe: "Mon activité" },
  { key: "mon-dossier", label: "Mon dossier RH", path: "/mon-dossier", icon: FileUser, groupe: "Mon espace" },
];

/** Visible pour les chefs de secteur (et le gérant). */
export const CHEF_NAV_ITEMS = [
  { key: "chef-equipe", label: "Vue d'ensemble", path: "/equipe", icon: LayoutDashboard, exact: true },
  { key: "chef-commerciaux", label: "Mes commerciaux", path: "/equipe/commerciaux", icon: Users },
  { key: "chef-annuaire", label: "Annuaire de l'équipe", path: "/equipe/annuaire", icon: Contact },
  { key: "chef-bilans", label: "Bilans et KPI", path: "/equipe/bilans", icon: BarChart3 },
  { key: "chef-conformite", label: "Conformité", path: "/equipe/conformite", icon: ClipboardCheck },
  { key: "chef-archive", label: "Archive", path: "/equipe/archive", icon: Archive },
];

/** Visible uniquement pour les agents dont le rôle est "gerant". */
export const GERANT_NAV_ITEMS = [
  { key: "gerant-dashboard", label: "Vue d'ensemble", path: "/gerant", icon: ShieldCheck, exact: true },
  { key: "gerant-pilotage", label: "Pilotage financier", path: "/gerant/pilotage", icon: Gauge },
  { key: "gerant-objectifs", label: "Objectifs", path: "/gerant/objectifs", icon: Target, groupe: "Pilotage" },
  { key: "gerant-bilans", label: "Bilans et KPI", path: "/gerant/bilans", icon: BarChart3, groupe: "Pilotage" },
  { key: "gerant-mandats",  label: "Tous les mandats", path: "/gerant/mandats", icon: Car, groupe: "Mandats" },
  { key: "feux-verts", label: "Feu vert mandat", path: "/feux-verts", icon: BadgeCheck, groupe: "Mandats" },
  { key: "gerant-leads", label: "Demandes du site", path: "/gerant/leads", icon: Inbox, groupe: "Mandats" },
  { key: "gerant-conformite", label: "Conformité", path: "/gerant/conformite", icon: ClipboardCheck, groupe: "Mandats" },
  { key: "gerant-archive", label: "Archive", path: "/gerant/archive", icon: Archive, groupe: "Mandats" },
  { key: "gerant-finance",   label: "Suivi financier", path: "/gerant/finance", icon: Receipt, groupe: "Finance" },
  { key: "gerant-commerciaux", label: "Commerciaux", path: "/gerant/commerciaux", icon: Users, groupe: "Équipe" },
  { key: "gerant-annuaire", label: "Annuaire de l'équipe", path: "/admin/equipe", icon: Contact, groupe: "Équipe" },
  { key: "gerant-postes", label: "Postes à pourvoir", path: "/gerant/postes", icon: Briefcase, groupe: "Équipe" },
  { key: "gerant-candidatures", label: "Candidatures", path: "/gerant/candidatures", icon: FileUser, groupe: "Équipe" },
  { key: "gerant-admin-rh", label: "Espace Admin et RH", path: "/admin", icon: UserCog, groupe: "Équipe" },
  { key: "gerant-assistants", label: "Assistants", path: "/gerant/assistants", icon: Bot, groupe: "Outils" },
  { key: "gerant-parametres", label: "Paramètres", path: "/gerant/parametres", icon: Settings, groupe: "Outils" },
];

/** Espace Administratif et RH : rôle "admin_rh" (et accessible au gérant). */
export const ADMIN_RH_NAV_ITEMS = [
  { key: "admin-dashboard", label: "Vue d'ensemble", path: "/admin", icon: UserCog, exact: true },
  { key: "admin-dossiers", label: "Dossiers salariés", path: "/admin/dossiers", icon: FileUser, groupe: "Salariés" },
  { key: "admin-equipe", label: "Équipe", path: "/admin/equipe", icon: Users, groupe: "Salariés" },
  { key: "admin-absences", label: "Congés et absences", path: "/admin/absences", icon: ClipboardCheck, groupe: "Salariés" },
  { key: "admin-ik", label: "Indemnités km", path: "/admin/ik", icon: Receipt, groupe: "Salariés" },
  { key: "admin-postes", label: "Postes à pourvoir", path: "/admin/postes", icon: Briefcase, groupe: "Recrutement" },
  { key: "admin-candidatures", label: "Candidatures", path: "/admin/candidatures", icon: FileUser, groupe: "Recrutement" },
  { key: "admin-modeles", label: "Modèles et obligations", path: "/admin/modeles", icon: Archive, groupe: "Documents" },
];

/** Regroupe les liens par catégorie en gardant l'ordre. Les liens sans catégorie restent en tête. */
export function grouper(items) {
  const libres = items.filter((i) => !i.groupe);
  const ordre = [];
  items.forEach((i) => { if (i.groupe && !ordre.includes(i.groupe)) ordre.push(i.groupe); });
  return { libres, groupes: ordre.map((titre) => ({ titre, items: items.filter((i) => i.groupe === titre) })) };
}
