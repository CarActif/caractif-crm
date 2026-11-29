import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { useCurrentAgent } from "@/context/CurrentAgentContext";
import { useParametres } from "@/hooks/useParametres";
import PlanningAgent from "@/components/gerant/PlanningAgent";
import { supabase } from "@/supabaseClient";
import { fetchObjectifs, objectifActif } from "@/lib/gerant/objectifs";
import { enrichirMandatCommission, getCommissionCommercialeCumulee } from "@/lib/commission";
import { LABEL_COLONNE_COMMISSION_BRUT } from "@/lib/commissionLabels";
import { formatEuro } from "@/utils/formatEuro";
import { toLocalISODate } from "@/lib/gerant/dateIso";

const VENDUS = ["Vendu", "Livré / garantie activée"];
const EN_COURS = ["Sous offre", "Paiement en séquestre"];
const A_VENDRE = ["Publié", "Mandat signé"];
const NB_MOIS_EVOLUTION = 6;

const ROLES = { commercial: "Commercial", chef_secteur: "Chef de secteur", gerant: "Gérant", admin_rh: "Admin et RH" };
const CONTRATS = { VDI: "VDI", CDI_essai: "CDI période d'essai", CDI_confirme: "CDI confirmé" };
const TYPES_RDV = { estimation: "Estimation", photos: "Photos", visite: "Visite", vente: "Vente", interne: "Interne" };
const STATUTS_RDV = {
  prevu: { l: "À venir", c: "bg-blue-100 text-blue-700" },
  realise: { l: "Réalisé", c: "bg-emerald-100 text-emerald-700" },
  signe: { l: "Signé", c: "bg-green-100 text-green-700" },
  non_signe: { l: "Pas de signature", c: "bg-red-100 text-red-700" },
  annule: { l: "Annulé", c: "bg-slate-200 text-slate-600" },
};

const moisKey = (ref) => new Date(ref.y, ref.m, 1);
const debutIso = (ref) => toLocalISODate(new Date(ref.y, ref.m, 1));
const finIso = (ref) => toLocalISODate(new Date(ref.y, ref.m + 1, 1));
const decale = (ref, n) => { const d = new Date(ref.y, ref.m + n, 1); return { y: d.getFullYear(), m: d.getMonth() }; };
const libelleMois = (ref, court) => moisKey(ref).toLocaleDateString("fr-FR", court ? { month: "short" } : { month: "long", year: "numeric" });
const dansMois = (iso, ref) => !!iso && iso.slice(0, 10) >= debutIso(ref) && iso.slice(0, 10) < finIso(ref);
const dateFr = (iso) => (iso ? new Date(iso).toLocaleDateString("fr-FR") : "—");
const pct = (a, b) => (b > 0 ? Math.round((a / b) * 100) : null);
const fmtPct = (v) => (v == null ? "—" : `${v} %`);

function Delta({ cur, prev }) {
  if (prev == null || (prev === 0 && cur === 0)) return null;
  const d = cur - prev;
  if (d === 0) return <span className="text-xs text-slate-500">= vs mois préc.</span>;
  return (
    <span className={`text-xs font-medium ${d > 0 ? "text-emerald-600" : "text-red-600"}`}>
      {d > 0 ? "▲" : "▼"} {Math.abs(Math.round(d)).toLocaleString("fr-FR")} vs mois préc.
    </span>
  );
}

/** Jauge d'objectif : au-delà de 100 % la bande continue en mode « booster ». */
function Jauge({ valeur, cible, petit = false, unite = "", euro = false, afficheBadge = true }) {
  const ratio = cible > 0 ? valeur / cible : 0;
  const depasse = ratio > 1;
  const base = depasse ? 100 / ratio : ratio * 100;
  const couleur = ratio >= 1 ? "bg-emerald-500" : ratio >= 0.66 ? "bg-blue-600" : "bg-amber-500";
  return (
    <div className="space-y-1">
      <style>{`@keyframes boostMove{from{background-position:0 0}to{background-position:28px 0}}@keyframes boostGlow{0%,100%{box-shadow:0 0 6px 1px rgba(251,191,36,.55)}50%{box-shadow:0 0 16px 4px rgba(251,191,36,.95)}}`}</style>
      <div className={`relative ${petit ? "h-2" : "h-4"} rounded-full bg-slate-200 overflow-visible`}>
        <div className={`absolute inset-y-0 left-0 ${couleur} ${depasse ? "rounded-l-full" : "rounded-full"} transition-all duration-700`} style={{ width: `${base}%` }} />
        {depasse && (
          <>
            <div
              className="absolute inset-y-0 rounded-r-full"
              style={{
                left: `${base}%`, right: 0,
                backgroundImage: "repeating-linear-gradient(45deg, rgba(255,255,255,.45) 0 7px, transparent 7px 14px), linear-gradient(90deg,#a3e635,#fbbf24,#f97316)",
                backgroundSize: "28px 28px, 100% 100%",
                animation: "boostMove 1s linear infinite, boostGlow 1.6s ease-in-out infinite",
              }}
            />
            <div className="absolute -top-1 -bottom-1 w-0.5 bg-white shadow" style={{ left: `${base}%` }} title="Objectif atteint" />
          </>
        )}
      </div>
      {afficheBadge && depasse && (
        <div className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-lime-400 via-amber-300 to-orange-400 px-2.5 py-0.5 text-xs font-bold text-slate-900 shadow">
          🚀 +{Math.round((ratio - 1) * 100)} % — objectif dépassé de {euro ? formatEuro(valeur - cible) : `${Math.round((valeur - cible) * 100) / 100}${unite}`}
        </div>
      )}
    </div>
  );
}

function Tuile({ titre, valeur, sous, delta }) {
  return (
    <div className="glass-card p-4 space-y-1">
      <div className="text-xs uppercase tracking-wide text-slate-500">{titre}</div>
      <div className="text-2xl font-bold text-slate-800">{valeur}</div>
      {sous && <div className="text-xs text-slate-500">{sous}</div>}
      {delta}
    </div>
  );
}

function Barres({ data, cible, unite }) {
  const max = Math.max(cible ?? 0, ...data.map((d) => d.value), 1) * 1.15;
  return (
    <div className="relative h-48">
      {/* zone des barres (alignée avec la ligne d'objectif) */}
      <div className="absolute inset-x-0 top-0 bottom-6">
        {cible != null && (
          <div className="absolute inset-x-0 border-t border-dashed border-orange-400 z-10" style={{ bottom: `${(cible / max) * 100}%` }}>
            <span className="absolute right-0 -top-5 text-xs text-orange-500">Objectif {cible}</span>
          </div>
        )}
        <div className="absolute inset-0 flex items-end gap-3">
          {data.map((d) => (
            <div key={d.label} className="flex-1 h-full relative">
              <div className={`absolute inset-x-0 bottom-0 rounded-t-lg ${d.actif ? "bg-blue-600" : "bg-blue-300"}`} style={{ height: `${(d.value / max) * 100}%`, minHeight: 2 }} />
              <span className="absolute inset-x-0 text-center text-xs font-semibold text-slate-700" style={{ bottom: `calc(${(d.value / max) * 100}% + 2px)` }}>{d.value}{unite}</span>
            </div>
          ))}
        </div>
      </div>
      <div className="absolute inset-x-0 bottom-0 h-6 flex gap-3">
        {data.map((d) => (
          <span key={d.label} className={`flex-1 text-center text-xs capitalize ${d.actif ? "font-semibold text-blue-700" : "text-slate-500"}`}>{d.label}</span>
        ))}
      </div>
    </div>
  );
}

function Paires({ items }) {
  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-sm">
      {items.map(([l, v]) => (
        <div key={l} className="min-w-0">
          <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{l}</dt>
          <dd className="font-medium text-slate-900">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

function Initiales({ a }) {
  return (
    <div className="h-16 w-16 md:h-20 md:w-20 shrink-0 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 text-white flex items-center justify-center text-xl md:text-2xl font-bold shadow-md">
      {(a.prenom?.[0] ?? "").toUpperCase()}{(a.nom?.[0] ?? "").toUpperCase()}
    </div>
  );
}

const dureeMin = (c) => Math.max(0, Math.round((new Date(c.derniere_activite) - new Date(c.debut)) / 60000));
const fmtDuree = (min) => (min >= 60 ? `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, "0")}` : `${min} min`);
function ilYa(iso) {
  if (!iso) return "jamais";
  const min = Math.round((Date.now() - new Date(iso)) / 60000);
  if (min < 5) return "en ligne";
  if (min < 60) return `il y a ${min} min`;
  if (min < 1440) return `il y a ${Math.round(min / 60)} h`;
  return `il y a ${Math.round(min / 1440)} j`;
}
function PastilleConnexion({ iso }) {
  const min = iso ? (Date.now() - new Date(iso)) / 60000 : Infinity;
  const c = min < 5 ? "bg-emerald-500" : min < 4320 ? "bg-amber-400" : "bg-red-500";
  return <span className="inline-flex items-center gap-1.5 whitespace-nowrap"><span className={`h-2.5 w-2.5 rounded-full ${c}`} />{ilYa(iso)}</span>;
}

export default function FicheAgent({ forcedId = null }) {
  const P = useParametres();
  const OBJECTIF_DEFAUT = P.objectif_ca_ht_defaut;
  const VENTES_MIN = P.ventes_min;
  const TAUX_CHEF_BASE = P.taux_chef_base / 100;
  const TAUX_CHEF_OBJECTIF = P.taux_chef_objectif / 100;
  const params = useParams();
  const id = forcedId ?? params.id;
  const { pathname } = useLocation();
  const { agent: viewer, isGerant } = useCurrentAgent();
  const chefMode = pathname.startsWith("/equipe");
  const base = chefMode ? "/equipe" : "/gerant/equipe";
  const canEdit = isGerant || viewer?.role === "chef_secteur";
  const auj = new Date();
  const [ref, setRef] = useState({ y: auj.getFullYear(), m: auj.getMonth() });
  const [agent, setAgent] = useState(null);
  const [chef, setChef] = useState(null);
  const [equipe, setEquipe] = useState([]);
  const [mandats, setMandats] = useState([]);
  const [rdv, setRdv] = useState([]);
  const [appels, setAppels] = useState([]);
  const [objectifs, setObjectifs] = useState([]);
  const [nbContacts, setNbContacts] = useState(0);
  const [objAgents, setObjAgents] = useState([]);
  const [connexions, setConnexions] = useState([]);
  const [msg, setMsg] = useState(null);
  const [filtreAgent, setFiltreAgent] = useState(null);
  const [vueMandats, setVueMandats] = useState("mois");
  const [plusMandats, setPlusMandats] = useState(false);
  const [erreur, setErreur] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let annule = false;
    (async () => {
      setLoading(true);
      setErreur(null);
      const { data: a, error } = await supabase.from("agents")
        .select("id, prenom, nom, role, statut_contrat, actif, telephone, email, secteur, departements, superviseur_id, created_at, photo_url")
        .eq("id", id).maybeSingle();
      if (annule) return;
      if (error || !a) { setErreur("Fiche introuvable."); setLoading(false); return; }
      const [sup, eq, objs] = await Promise.all([
        a.superviseur_id ? supabase.from("agents").select("id, prenom, nom").eq("id", a.superviseur_id).maybeSingle() : Promise.resolve({ data: null }),
        a.role === "chef_secteur"
          ? supabase.from("agents").select("id, prenom, nom, role, statut_contrat, actif, departements, telephone, email").eq("superviseur_id", a.id).order("prenom")
          : Promise.resolve({ data: [] }),
        fetchObjectifs().catch(() => []),
      ]);
      const membres = eq.data ?? [];
      const ids = a.role === "chef_secteur" ? membres.map((m) => m.id) : [a.id];
      const depuis = new Date(ref.y, ref.m - (NB_MOIS_EVOLUTION + 1), 1).toISOString();
      let mand = [], rd = [], ap = [], nbC = 0, ob = [], cx = [];
      if (ids.length) {
        const [m, r, j, c, o, k] = await Promise.all([
          supabase.from("mandats")
            .select("id, agent_id, marque, modele, annee, statut, prix_affiche, prix_net_vendeur, commission_ttc, validation_requise, date_mandat, date_vente, ville")
            .in("agent_id", ids).limit(2000),
          supabase.from("rdv").select("id, agent_id, type, statut, debut, lieu, compte_rendu, contacts(nom_complet)")
            .in("agent_id", ids).gte("debut", depuis).order("debut", { ascending: false }).limit(2000),
          supabase.from("journal_appels").select("id, agent_id, resultat, cree_le").in("agent_id", ids).gte("cree_le", depuis).limit(3000),
          supabase.from("contacts").select("id", { count: "exact", head: true }).in("agent_id", ids),
          supabase.from("objectifs_agents").select("agent_id, mois, ca_cible").in("agent_id", ids),
          supabase.from("connexions_agents").select("id, agent_id, debut, derniere_activite, appareil").in("agent_id", ids).gte("debut", depuis).order("debut", { ascending: false }).limit(3000),
        ]);
        ob = o.data ?? [];
        cx = k.data ?? [];
        mand = (m.data ?? []).map(enrichirMandatCommission);
        rd = r.data ?? [];
        ap = j.data ?? [];
        nbC = c.count ?? 0;
      }
      if (annule) return;
      setAgent(a); setChef(sup.data); setEquipe(membres); setObjectifs(objs);
      setObjAgents(ob); setConnexions(cx); setMandats(mand); setRdv(rd); setAppels(ap); setNbContacts(nbC); setLoading(false);
    })();
    return () => { annule = true; };
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  const estChef = agent?.role === "chef_secteur";
  const membres = estChef ? equipe : agent ? [agent] : [];

  /** Statistiques d'un agent (ou d'une liste d'agents) sur un mois. */
  const stats = useMemo(() => {
    const calc = (ids, r) => {
      const vendus = mandats.filter((m) => ids.includes(m.agent_id) && VENDUS.includes(m.statut) && dansMois(m.date_vente, r));
      const parAgent = {};
      vendus.forEach((v) => { parAgent[v.agent_id] = (parAgent[v.agent_id] ?? 0) + (Number(v.ca_ht) || 0); });
      const caHt = vendus.reduce((s, v) => s + (Number(v.ca_ht) || 0), 0);
      const commissionBrut = Object.values(parAgent).reduce((s, base) => s + getCommissionCommercialeCumulee(base), 0);
      const rd = rdv.filter((x) => ids.includes(x.agent_id) && dansMois(x.debut, r));
      const faits = rd.filter((x) => ["realise", "signe", "non_signe"].includes(x.statut));
      const est = rd.filter((x) => x.type === "estimation" && ["signe", "non_signe"].includes(x.statut));
      const sig = est.filter((x) => x.statut === "signe");
      const ap = appels.filter((x) => ids.includes(x.agent_id) && dansMois(x.cree_le, r));
      return {
        ventes: vendus.length,
        caHt,
        commissionBrut,
        commissionTtc: vendus.reduce((s, v) => s + (Number(v.commission_ttc) || 0), 0),
        panier: vendus.length ? vendus.reduce((s, v) => s + (Number(v.prix_affiche) || 0), 0) / vendus.length : 0,
        mandatsSignes: mandats.filter((m) => ids.includes(m.agent_id) && dansMois(m.date_mandat, r)).length,
        rdvTotal: rd.length,
        rdvFaits: faits.length,
        tauxSignature: pct(sig.length, est.length),
        appels: ap.length,
        appelsJoints: ap.filter((x) => x.resultat !== "injoignable").length,
        vendus,
      };
    };
    return calc;
  }, [mandats, rdv, appels]);

  if (loading) return <div className="glass-card p-6">Chargement de la fiche…</div>;
  if (erreur || !agent) return <div className="glass-card p-6">{erreur ?? "Fiche introuvable."} <Link to="/gerant/commerciaux" className="text-blue-600 underline">Retour</Link></div>;

  const ids = membres.map((m) => m.id);
  const cible = (a, r = ref) =>
    Number(objAgents.find((o) => o.agent_id === a.id && o.mois === debutIso(r))?.ca_cible) ||
    Number(objectifActif(objectifs, a.statut_contrat ?? null, moisKey(r))?.ca_cible) ||
    Number(objectifActif(objectifs, null, moisKey(r))?.ca_cible) || OBJECTIF_DEFAUT;
  const objectifEquipe = membres.reduce((s, m) => s + Number(cible(m)), 0) || OBJECTIF_DEFAUT;
  const objectif = estChef ? objectifEquipe : Number(cible(agent));

  const cur = stats(ids, ref);
  const prev = stats(ids, decale(ref, -1));
  const progression = Math.round((cur.caHt / Math.max(objectif, 1)) * 100);
  const mois = Array.from({ length: NB_MOIS_EVOLUTION }, (_, i) => decale(ref, i - (NB_MOIS_EVOLUTION - 1)));
  const evolution = mois.map((r) => ({ r, s: stats(ids, r) }));

  /** Commission du chef : 1 % du CA HT de l'équipe, 3 % si l'objectif collectif de CA HT est atteint. */
  const commissionChef = (r) => {
    const st = stats(ids, r);
    const obj = equipe.reduce((t, m) => t + Number(cible(m, r)), 0);
    const atteint = obj > 0 && st.caHt >= obj;
    const taux = atteint ? TAUX_CHEF_OBJECTIF : TAUX_CHEF_BASE;
    return { obj, ventes: st.ventes, caHt: st.caHt, atteint, taux, montant: st.caHt * taux, gainPalier: st.caHt * (TAUX_CHEF_OBJECTIF - TAUX_CHEF_BASE) };
  };
  const cc = estChef ? commissionChef(ref) : null;
  const derniereCx = (aid) => connexions.find((c) => c.agent_id === aid)?.derniere_activite ?? null;
  const cxMois = connexions.filter((c) => dansMois(c.debut, ref));
  const cxStats = {
    sessions: cxMois.length,
    jours: new Set(cxMois.map((c) => toLocalISODate(new Date(c.debut)))).size,
    minutes: cxMois.reduce((t, c) => t + dureeMin(c), 0),
  };
  const sauverObjectif = async (aid, valeur) => {
    const n = Number(valeur);
    if (!Number.isFinite(n) || n < 0) return;
    const { error } = await supabase.from("objectifs_agents").upsert(
      { agent_id: aid, mois: debutIso(ref), ca_cible: Math.round(n), fixe_par: viewer?.id ?? null, modifie_le: new Date().toISOString() },
      { onConflict: "agent_id,mois" }
    );
    if (error) { setMsg(`Erreur : ${error.message}`); return; }
    setObjAgents((prev) => [...prev.filter((o) => !(o.agent_id === aid && o.mois === debutIso(ref))), { agent_id: aid, mois: debutIso(ref), ca_cible: Math.round(n) }]);
    setMsg(`Objectif enregistré pour ${libelleMois(ref)}.`);
  };
  const appliquerATous = async (valeur) => { for (const m of equipe) await sauverObjectif(m.id, valeur); setMsg(`Objectif de ${formatEuro(Number(valeur))} HT appliqué à toute l'équipe pour ${libelleMois(ref)}.`); };
  const groupes = [
    { k: "inactifs", icone: "📴", titre: "Inactifs", sous: `Pas connectés depuis ${P.alerte_inactivite_jours} jours`, accent: "border-l-amber-400", pastille: "bg-amber-100 text-amber-800", items: [] },
    { k: "retard", icone: "📉", titre: "En retard", sous: `Moins de ${P.alerte_retard_pct} % du CA HT visé au ${P.alerte_retard_jour} du mois`, accent: "border-l-red-400", pastille: "bg-red-100 text-red-800", items: [] },
    { k: "cr", icone: "📝", titre: "Comptes rendus", sous: "RDV passés sans retour", accent: "border-l-orange-400", pastille: "bg-orange-100 text-orange-800", items: [] },
  ];
  if (estChef) {
    const courant = ref.y === auj.getFullYear() && ref.m === auj.getMonth();
    equipe.forEach((m) => {
      const st = stats([m.id], ref); const c = Number(cible(m));
      const cx = derniereCx(m.id);
      if (!cx || Date.now() - new Date(cx) > P.alerte_inactivite_jours * 86400000) groupes[0].items.push({ id: m.id, nom: m.prenom, detail: cx ? `${Math.round((Date.now() - new Date(cx)) / 86400000)} j` : "jamais" });
      if (courant && auj.getDate() >= P.alerte_retard_jour && st.caHt < c * (P.alerte_retard_pct / 100)) groupes[1].items.push({ id: m.id, nom: m.prenom, detail: `${Math.round(st.caHt / c * 100)} %` });
      const n = rdv.filter((x) => x.agent_id === m.id && x.statut === "prevu" && new Date(x.debut) < new Date()).length;
      if (n) groupes[2].items.push({ id: m.id, nom: m.prenom, detail: `${n}` });
    });
  }
  const aSurveiller = groupes.filter((g) => g.items.length);
  const stock = mandats.filter((m) => ids.includes(m.agent_id));
  const nbStock = {
    aVendre: stock.filter((m) => A_VENDRE.includes(m.statut)).length,
    enCours: stock.filter((m) => EN_COURS.includes(m.statut)).length,
  };
  const valeurStock = stock.filter((m) => [...A_VENDRE, ...EN_COURS].includes(m.statut)).reduce((s, m) => s + (Number(m.prix_affiche) || 0), 0);
  const mandatsMois = stock
    .filter((m) => dansMois(m.date_mandat, ref) || dansMois(m.date_vente, ref))
    .sort((a, b) => (b.date_vente ?? b.date_mandat ?? "").localeCompare(a.date_vente ?? a.date_mandat ?? ""));
  const nomAgent = (aid) => { const m = membres.find((x) => x.id === aid); return m ? `${m.prenom} ${m.nom}` : ""; };
  const rdvMois = rdv.filter((x) => dansMois(x.debut, ref));
  const rdvParType = Object.keys(TYPES_RDV).map((t) => ({ t, n: rdvMois.filter((x) => x.type === t).length })).filter((x) => x.n);
  const badgeStatut = (s) =>
    VENDUS.includes(s) ? "bg-green-100 text-green-700" : EN_COURS.includes(s) ? "bg-amber-100 text-amber-700" : "bg-blue-100 text-blue-700";

  return (
    <div className="space-y-5">
      {!forcedId && <Link to={chefMode ? "/equipe" : "/gerant/commerciaux"} className="text-sm text-blue-600 hover:underline">← Retour à l'équipe</Link>}

      {/* En-tête */}
      <div className="glass-card p-4 md:p-5">
        <div className="flex items-center gap-4">
          {agent.photo_url ? <img src={agent.photo_url} alt="" className="h-16 w-16 md:h-20 md:w-20 shrink-0 rounded-full object-cover ring-2 ring-white shadow" /> : <Initiales a={agent} />}
          <div className="min-w-0 flex-1">
            <h1 className="text-xl md:text-2xl font-bold text-slate-900 leading-tight break-words">{agent.prenom} {agent.nom}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-indigo-100 text-indigo-700">{ROLES[agent.role] ?? agent.role}</span>
              {agent.statut_contrat && <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-700 ring-1 ring-slate-200">{CONTRATS[agent.statut_contrat] ?? agent.statut_contrat}</span>}
              <span className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${agent.actif === false ? "bg-red-100 text-red-700" : "bg-emerald-100 text-emerald-700"}`}>{agent.actif === false ? "Inactif" : "Actif"}</span>
            </div>
          </div>
        </div>

        <dl className="mt-4 pt-4 border-t border-slate-200 grid grid-cols-2 lg:grid-cols-4 gap-x-4 gap-y-4 text-sm">
          <div className="min-w-0"><dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Téléphone</dt><dd className="mt-0.5 text-slate-900">{agent.telephone ? <a className="text-blue-700 font-medium" href={`tel:${agent.telephone}`}>{agent.telephone}</a> : "—"}</dd></div>
          <div className="min-w-0"><dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Secteur</dt><dd className="mt-0.5 text-slate-900 break-words">{agent.secteur || "—"}</dd></div>
          <div className="min-w-0 col-span-2 lg:col-span-1"><dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Email</dt><dd className="mt-0.5 text-slate-900 break-all">{agent.email ? <a className="text-blue-700 font-medium" href={`mailto:${agent.email}`}>{agent.email}</a> : "—"}</dd></div>
          <div className="min-w-0"><dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Départements</dt><dd className="mt-0.5 text-slate-900">{(agent.departements ?? []).length ? agent.departements.join(", ") : "—"}</dd></div>
          <div className="min-w-0"><dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Arrivé le</dt><dd className="mt-0.5 text-slate-900">{dateFr(agent.created_at)}</dd></div>
          {chef && <div className="min-w-0"><dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Chef de secteur</dt><dd className="mt-0.5 text-slate-900">{chefMode ? `${chef.prenom} ${chef.nom}` : <Link className="text-blue-700 font-medium" to={`${base}/${chef.id}`}>{chef.prenom} {chef.nom}</Link>}</dd></div>}
          <div className="min-w-0"><dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Dernière connexion</dt><dd className="mt-0.5 text-slate-900"><PastilleConnexion iso={estChef ? (equipe.map((m) => derniereCx(m.id)).filter(Boolean).sort().pop() ?? null) : derniereCx(agent.id)} /></dd></div>
          {estChef && <div className="min-w-0"><dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Équipe</dt><dd className="mt-0.5 text-slate-900">{equipe.length} commercial{equipe.length > 1 ? "aux" : ""}</dd></div>}
        </dl>

        {!estChef && !chefMode && (
          <Link to={`/gerant/mandats?agent=${agent.id}`} className="mt-4 block px-4 py-3 rounded-xl bg-blue-600 text-white text-sm font-medium text-center hover:bg-blue-700 md:inline-block">Tous ses mandats</Link>
        )}
      </div>

      {/* Navigation mois */}
      <div className="space-y-1.5">
        <div className="flex items-center gap-2">
          <button type="button" aria-label="Mois précédent" className="glass-btn-secondary !px-0 w-11 shrink-0" onClick={() => setRef(decale(ref, -1))}>←</button>
          <div className="flex-1 md:flex-none px-4 py-2.5 rounded-xl bg-white border border-slate-300 font-semibold capitalize md:min-w-[11rem] text-center">{libelleMois(ref)}</div>
          <button type="button" aria-label="Mois suivant" className="glass-btn-secondary !px-0 w-11 shrink-0" onClick={() => setRef(decale(ref, 1))}>→</button>
          <button type="button" className="text-sm font-medium text-blue-700 px-2 whitespace-nowrap" onClick={() => setRef({ y: auj.getFullYear(), m: auj.getMonth() })}>Mois en cours</button>
        </div>
        <p className="text-xs text-slate-500 px-1">{estChef ? "Statistiques groupées de l'équipe" : "Statistiques individuelles"}</p>
      </div>

      {/* À surveiller */}
      {estChef && (
        aSurveiller.length === 0 ? (
          <div className="rounded-2xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">✅ Rien à signaler : l'équipe est active et dans les temps.</div>
        ) : (
          <div className="grid gap-3 md:grid-cols-3">
            {aSurveiller.map((g) => (
              <div key={g.k} className={`rounded-2xl bg-white border border-slate-200 border-l-4 p-4 shadow-sm ${g.accent}`}>
                <div className="flex items-start gap-3">
                  <div className="flex-1 min-w-0 leading-tight"><div className="font-semibold text-slate-900">{g.icone} {g.titre}</div><div className="mt-1 text-xs text-slate-500">{g.sous}</div></div>
                  <div className={`shrink-0 min-w-9 h-9 px-2 rounded-full grid place-items-center text-sm font-bold ${g.pastille}`}>{g.items.length}</div>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {g.items.map((it) => (
                    <Link key={it.id} to={`${base}/${it.id}`} className="rounded-full bg-slate-50 border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-800">{it.nom} <span className="text-slate-500">· {it.detail}</span></Link>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {/* Objectif */}
      <div className="glass-card p-4 space-y-2">
        <div className="flex flex-wrap justify-between gap-2 text-sm">
          <span className="font-semibold text-slate-800">Objectif CA HT {estChef ? "de l'équipe" : ""} — {formatEuro(cur.caHt)} / {formatEuro(objectif)}</span>
          <span className={progression >= 100 ? "text-emerald-600 font-semibold" : "text-slate-600"}>{progression} %</span>
        </div>
        <Jauge valeur={cur.caHt} cible={objectif} euro />
        <div className="pt-2">
          <div className="flex justify-between text-xs text-slate-600 mb-1"><span>Ventes : {cur.ventes} / {VENTES_MIN * Math.max(membres.length, 1)} minimum</span><span>{Math.round((cur.ventes / (VENTES_MIN * Math.max(membres.length, 1))) * 100)} %</span></div>
          <Jauge valeur={cur.ventes} cible={VENTES_MIN * Math.max(membres.length, 1)} petit afficheBadge={false} />
        </div>
        {canEdit && agent.role === "commercial" && (
          <div className="flex flex-wrap items-center gap-2 pt-1 text-sm">
            <span className="text-slate-600 capitalize">Objectif de {libelleMois(ref)} :</span>
            <input key={`${agent.id}-${ref.y}-${ref.m}-${objectif}`} type="number" min="0" step="500" defaultValue={objectif} className="glass-input w-28 py-1" id="obj-agent" />
            <span className="text-slate-600">€ HT</span>
            <button type="button" className="px-3 py-1 rounded-lg bg-blue-600 text-white" onClick={() => sauverObjectif(agent.id, document.getElementById("obj-agent").value)}>Fixer</button>
          </div>
        )}
        {msg && <p className="text-xs text-emerald-700">{msg}</p>}
      </div>

      {/* KPI */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Tuile titre="Ventes" valeur={cur.ventes} sous={`Panier moyen ${formatEuro(cur.panier)}`} delta={<Delta cur={cur.ventes} prev={prev.ventes} />} />
        <Tuile titre="CA HT" valeur={formatEuro(cur.caHt)} delta={<Delta cur={cur.caHt} prev={prev.caHt} />} />
        <Tuile titre={LABEL_COLONNE_COMMISSION_BRUT} valeur={formatEuro(cur.commissionBrut)} sous="Tranches progressives" delta={<Delta cur={cur.commissionBrut} prev={prev.commissionBrut} />} />
        <Tuile titre="Commissions TTC encaissées" valeur={formatEuro(cur.commissionTtc)} delta={<Delta cur={cur.commissionTtc} prev={prev.commissionTtc} />} />
        <Tuile titre="Mandats signés" valeur={cur.mandatsSignes} delta={<Delta cur={cur.mandatsSignes} prev={prev.mandatsSignes} />} />
        <Tuile titre="Taux de signature" valeur={fmtPct(cur.tauxSignature)} sous="Estimations signées / traitées" />
        <Tuile titre="RDV" valeur={cur.rdvTotal} sous={`${cur.rdvFaits} réalisés`} delta={<Delta cur={cur.rdvTotal} prev={prev.rdvTotal} />} />
        <Tuile titre="Appels" valeur={cur.appels} sous={`${cur.appelsJoints} joints (${fmtPct(pct(cur.appelsJoints, cur.appels))})`} delta={<Delta cur={cur.appels} prev={prev.appels} />} />
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Tuile titre="Véhicules à vendre" valeur={nbStock.aVendre} sous="Mandats signés / publiés" />
        <Tuile titre="En cours de vente" valeur={nbStock.enCours} sous="Sous offre / séquestre" />
        <Tuile titre="Valeur du stock" valeur={formatEuro(valeurStock)} />
        <Tuile titre="Contacts suivis" valeur={nbContacts} />
      </div>

      {/* Commission du chef */}
      {estChef && cc && (
        <div className={`rounded-2xl border p-5 shadow-sm bg-gradient-to-br ${cc.atteint ? "from-emerald-50 via-lime-50 to-amber-100 border-emerald-300" : "from-slate-50 to-blue-50 border-slate-200"}`}>
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex-1 min-w-[14rem]">
              <div className="text-xs uppercase tracking-wide text-slate-500">Commission du chef de secteur — <span className="capitalize">{libelleMois(ref)}</span></div>
              <div className="text-3xl font-extrabold text-slate-800">{formatEuro(cc.montant)} <span className="text-sm font-medium text-slate-500">brut</span></div>
              <div className="text-sm text-slate-600 mt-1">{Math.round(cc.taux * 100)} % × CA HT de l'équipe ({formatEuro(cc.caHt)})</div>
            </div>
            <div className="flex-1 min-w-[14rem] space-y-1 text-sm">
              <span className={`inline-block rounded-full px-3 py-1 font-semibold ${cc.atteint ? "bg-emerald-500 text-white" : "bg-slate-200 text-slate-700"}`}>
                {cc.atteint ? `🎯 Palier ${P.taux_chef_objectif} % atteint` : `Palier ${P.taux_chef_base} %`}
              </span>
              <p className="text-slate-600">
                Objectif collectif : {formatEuro(cc.caHt)} / {formatEuro(cc.obj)} de CA HT.{" "}
                {cc.atteint
                  ? cc.caHt > cc.obj ? `Dépassé de ${formatEuro(cc.caHt - cc.obj)} (+${Math.round((cc.caHt / cc.obj - 1) * 100)} %).` : "Atteint pile."
                  : `Encore ${formatEuro(cc.obj - cc.caHt)} de CA HT pour passer à ${P.taux_chef_objectif} %.`}
              </p>
              <p className="text-xs text-slate-400">Règle : {P.taux_chef_base} % du CA HT de l'équipe, {P.taux_chef_objectif} % si l'objectif collectif est atteint ou dépassé (modifiable dans Paramètres).</p>
            </div>
          </div>
        </div>
      )}

      {/* Évolution */}
      <div className="glass-card p-4 space-y-3">
        <h2 className="font-semibold text-lg text-slate-800">Évolution — {NB_MOIS_EVOLUTION} derniers mois</h2>
        <div className="grid lg:grid-cols-2 gap-6">
          <div>
            <div className="text-sm text-slate-600 mb-1">CA HT par mois (k€)</div>
            <Barres data={evolution.map(({ r, s }) => ({ label: libelleMois(r, true), value: Math.round(s.caHt / 100) / 10, actif: r.y === ref.y && r.m === ref.m }))} cible={objectif / 1000} unite="k" />
          </div>
          <div>
            <div className="text-sm text-slate-600 mb-1">{LABEL_COLONNE_COMMISSION_BRUT} (k€)</div>
            <Barres data={evolution.map(({ r, s }) => ({ label: libelleMois(r, true), value: Math.round(s.commissionBrut / 100) / 10, actif: r.y === ref.y && r.m === ref.m }))} unite="k" />
          </div>
        </div>
        <div className="md:hidden space-y-2">
          {[...evolution].reverse().map(({ r, s }) => (
            <div key={`m-${r.y}-${r.m}`} className={`rounded-2xl border p-3 ${r.y === ref.y && r.m === ref.m ? "border-blue-300 bg-blue-50" : "border-slate-200 bg-white"}`}>
              <div className="mb-2 font-semibold capitalize text-slate-900">{libelleMois(r)}</div>
              <Paires items={[["Ventes", s.ventes], ["CA HT", formatEuro(s.caHt)], [LABEL_COLONNE_COMMISSION_BRUT, formatEuro(s.commissionBrut)], ["Mandats signés", s.mandatsSignes], ["RDV", s.rdvTotal], ["Taux sign.", fmtPct(s.tauxSignature)], ["Appels", s.appels], ...(estChef ? [["Commission chef", formatEuro(commissionChef(r).montant)]] : [])]} />
            </div>
          ))}
        </div>
        <table className="glass-table glass-card overflow-hidden hidden md:table">
          <thead><tr><th>Mois</th><th>Ventes</th><th>CA HT</th><th>{LABEL_COLONNE_COMMISSION_BRUT}</th><th>Mandats signés</th><th>RDV</th><th>Taux sign.</th><th>Appels</th>{estChef && <th>Commission chef</th>}</tr></thead>
          <tbody>
            {[...evolution].reverse().map(({ r, s }) => (
              <tr key={`${r.y}-${r.m}`} className={`glass-table-row ${r.y === ref.y && r.m === ref.m ? "font-semibold bg-blue-50/60" : ""}`}>
                <td className="capitalize">{libelleMois(r)}</td><td>{s.ventes}</td><td>{formatEuro(s.caHt)}</td><td>{formatEuro(s.commissionBrut)}</td>
                <td>{s.mandatsSignes}</td><td>{s.rdvTotal}</td><td>{fmtPct(s.tauxSignature)}</td><td>{s.appels}</td>{estChef && (() => { const k = commissionChef(r); return <td>{formatEuro(k.montant)} <span className="text-xs text-slate-400">({Math.round(k.taux * 100)} %)</span></td>; })()}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Équipe (chef) */}
      {estChef && (
        <div className="glass-card p-4 space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="font-semibold text-lg text-slate-800 capitalize">Équipe — {libelleMois(ref)}</h2>
            {canEdit && equipe.length > 0 && (
              <div className="ml-auto flex items-center gap-2 text-sm">
                <span className="text-slate-600">Même objectif pour tous :</span>
                <input id="obj-tous" type="number" min="0" step="500" defaultValue={OBJECTIF_DEFAUT} className="glass-input w-24 py-1" /><span className="text-slate-600">€ HT</span>
                <button type="button" className="px-3 py-1 rounded-lg bg-blue-600 text-white" onClick={() => appliquerATous(document.getElementById("obj-tous").value)}>Appliquer</button>
              </div>
            )}
          </div>
          <div className="md:hidden space-y-2">
            {equipe.map((m) => {
              const s = stats([m.id], ref);
              const c = Number(cible(m));
              return (
                <div key={`c-${m.id}`} className="rounded-2xl border border-slate-200 bg-white p-3 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <Link className="text-blue-700 font-semibold" to={`${base}/${m.id}`}>{m.prenom} {m.nom}</Link>
                    <span className="text-xs"><PastilleConnexion iso={derniereCx(m.id)} /></span>
                  </div>
                  <Jauge valeur={s.caHt} cible={c} petit afficheBadge={false} />
                  <Paires items={[["CA HT", formatEuro(s.caHt)], ["Objectif", formatEuro(c)], ["Ventes", s.ventes], [LABEL_COLONNE_COMMISSION_BRUT, formatEuro(s.commissionBrut)], ["Mandats", s.mandatsSignes], ["RDV", s.rdvTotal], ["Taux sign.", fmtPct(s.tauxSignature)], ["Appels", s.appels]]} />
                  {canEdit && (
                    <div className="flex items-center gap-2 text-sm">
                      <span className="text-slate-600">Objectif CA HT</span>
                      <input key={`mo-${m.id}-${ref.m}-${c}`} type="number" min="0" step="500" defaultValue={c} className="glass-input w-28 py-1"
                        onBlur={(e) => { if (Number(e.target.value) !== c) sauverObjectif(m.id, e.target.value); }} />
                    </div>
                  )}
                  <Link to={`/agenda?agent=${m.id}`} className="inline-block text-sm font-medium text-blue-700">Voir son agenda</Link>
                </div>
              );
            })}
            {equipe.length === 0 && <p className="text-center glass-muted py-4 text-sm">Aucun commercial rattaché.</p>}
          </div>
          <div className="overflow-x-auto hidden md:block">
          <table className="glass-table glass-card overflow-hidden">
            <thead><tr><th>Commercial</th><th>Connexion</th><th>Objectif CA HT</th><th>Avancement</th><th>CA HT</th><th>Ventes</th><th>{LABEL_COLONNE_COMMISSION_BRUT}</th><th>Mandats</th><th>RDV</th><th>Taux sign.</th><th>Appels</th></tr></thead>
            <tbody>
              {equipe.map((m) => {
                const s = stats([m.id], ref);
                const c = Number(cible(m));
                const av = Math.round((s.caHt / Math.max(c, 1)) * 100);
                return (
                  <tr key={m.id} className="glass-table-row">
                    <td className="whitespace-nowrap"><Link className="text-blue-600 hover:underline font-medium" to={`${base}/${m.id}`}>{m.prenom} {m.nom}</Link></td>
                    <td className="text-sm"><PastilleConnexion iso={derniereCx(m.id)} /> <Link to={`/agenda?agent=${m.id}`} className="ml-2 text-xs text-blue-600 hover:underline" title="Voir son agenda">📅</Link></td>
                    <td>{canEdit ? (
                      <input key={`${m.id}-${ref.m}-${c}`} type="number" min="0" step="500" defaultValue={c} className="glass-input w-24 py-1"
                        onBlur={(e) => { if (Number(e.target.value) !== c) sauverObjectif(m.id, e.target.value); }} />
                    ) : c}</td>
                                        <td className="min-w-[9rem]"><Jauge valeur={s.caHt} cible={c} petit afficheBadge={false} /><span className={`text-xs ${av > 100 ? "font-bold text-orange-600" : av < 70 ? "text-amber-600" : "text-slate-500"}`}>{av > 100 ? `🚀 +${av - 100} %` : `${av} %`}</span></td>
                    <td>{formatEuro(s.caHt)}</td><td>{s.ventes}</td>
                    <td>{formatEuro(s.commissionBrut)}</td><td>{s.mandatsSignes}</td><td>{s.rdvTotal}</td><td>{fmtPct(s.tauxSignature)}</td><td>{s.appels}</td>
                  </tr>
                );
              })}
              <tr className="glass-table-row font-semibold bg-slate-50/60">
                <td>Total équipe</td><td /><td>{formatEuro(objectif)}</td><td>{progression > 100 ? `🚀 +${progression - 100} %` : `${progression} %`}</td><td>{formatEuro(cur.caHt)}</td><td>{cur.ventes}</td><td>{formatEuro(cur.commissionBrut)}</td><td>{cur.mandatsSignes}</td><td>{cur.rdvTotal}</td><td>{fmtPct(cur.tauxSignature)}</td><td>{cur.appels}</td>
              </tr>
              {equipe.length === 0 && <tr><td colSpan={11} className="text-center glass-muted py-4">Aucun commercial rattaché.</td></tr>}
            </tbody>
          </table>
          </div>
          <p className="text-xs text-slate-500">Modifiez un objectif directement dans le tableau : il s'enregistre en quittant la case.</p>
        </div>
      )}

      {/* Connexions */}
      <div className="glass-card p-4 md:p-5 space-y-4">
        <div>
          <h2 className="font-semibold text-lg text-slate-900 capitalize">Connexions au CRM</h2>
          <p className="text-sm text-slate-500 capitalize">{libelleMois(ref)}</p>
        </div>
        <div className="grid grid-cols-3 gap-2.5">
          {[["Sessions", cxStats.sessions], ["Jours", cxStats.jours], ["Temps total", fmtDuree(cxStats.minutes)]].map(([l, v]) => (
            <div key={l} className="rounded-2xl bg-slate-50 ring-1 ring-slate-200 px-3 py-3 text-center">
              <div className="text-xl md:text-2xl font-bold text-slate-900 leading-tight break-words">{v}</div>
              <div className="mt-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400">{l}</div>
            </div>
          ))}
        </div>
        <div className="md:hidden space-y-2 max-h-96 overflow-y-auto">
          {cxMois.slice(0, 60).map((c) => (
            <div key={`cx-${c.id}`} className="flex items-center gap-3 rounded-2xl bg-white ring-1 ring-slate-200 px-3 py-2.5">
              <div className="h-10 w-10 shrink-0 rounded-xl bg-blue-50 text-blue-700 grid place-items-center text-xs font-bold leading-none text-center">
                {new Date(c.debut).toLocaleDateString("fr-FR", { day: "2-digit" })}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-slate-900 capitalize truncate">{new Date(c.debut).toLocaleDateString("fr-FR", { weekday: "long", month: "short" })}{estChef ? ` · ${nomAgent(c.agent_id)}` : ""}</p>
                <p className="text-xs text-slate-500">
                  {new Date(c.debut).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })} à {new Date(c.derniere_activite).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })} · {c.appareil ?? "—"}
                </p>
              </div>
              <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">{fmtDuree(dureeMin(c))}</span>
            </div>
          ))}
          {cxMois.length === 0 && <p className="text-center glass-muted py-4 text-sm">Aucune connexion enregistrée ce mois-ci.</p>}
        </div>
        <div className="overflow-x-auto max-h-80 overflow-y-auto hidden md:block">
          <table className="glass-table glass-card overflow-hidden">
            <thead><tr>{estChef && <th>Commercial</th>}<th>Date</th><th>Début</th><th>Fin</th><th>Durée</th><th>Appareil</th></tr></thead>
            <tbody>
              {cxMois.slice(0, 60).map((c) => (
                <tr key={c.id} className="glass-table-row">
                  {estChef && <td className="whitespace-nowrap">{nomAgent(c.agent_id)}</td>}
                  <td>{new Date(c.debut).toLocaleDateString("fr-FR", { weekday: "short", day: "2-digit", month: "short" })}</td>
                  <td>{new Date(c.debut).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}</td>
                  <td>{new Date(c.derniere_activite).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}</td>
                  <td>{fmtDuree(dureeMin(c))}</td><td>{c.appareil ?? "—"}</td>
                </tr>
              ))}
              {cxMois.length === 0 && <tr><td colSpan={estChef ? 6 : 5} className="text-center glass-muted py-4">Aucune connexion enregistrée ce mois-ci.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      {/* Emploi du temps & agenda */}
      {agent.role === "commercial" && <PlanningAgent agentId={agent.id} canEdit={canEdit} />}

      {/* Mandats */}
      {(() => {
        const base0 = vueMandats === "mois" ? mandatsMois : vueMandats === "stock" ? stock.filter((m) => [...A_VENDRE, ...EN_COURS].includes(m.statut)) : stock;
        const liste = base0.filter((m) => !filtreAgent || m.agent_id === filtreAgent);
        const cols = [
          { t: "À vendre", i: "🟦", f: (m) => A_VENDRE.includes(m.statut), c: "border-blue-300" },
          { t: "En cours de vente", i: "🟧", f: (m) => EN_COURS.includes(m.statut), c: "border-amber-300" },
          { t: "Vendus", i: "🟩", f: (m) => VENDUS.includes(m.statut), c: "border-emerald-300" },
        ];
        const LIM = 5;
        return (
          <div className="glass-card p-4 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-semibold text-lg text-slate-800">{estChef ? "Mandats de l'équipe" : "Mandats"}</h2>
              <div className="w-full md:w-auto md:ml-auto flex rounded-xl border border-slate-300 bg-slate-100 p-1 text-sm">
                {[["mois", `Ce mois (${mandatsMois.length})`], ["stock", "Stock actuel"], ["tous", "Tous"]].map(([k, l]) => (
                  <button key={k} type="button" onClick={() => setVueMandats(k)} className={`flex-1 md:flex-none px-3 py-1.5 rounded-lg whitespace-nowrap ${vueMandats === k ? "bg-blue-600 text-white shadow" : "text-slate-700"}`}>{l}</button>
                ))}
              </div>
            </div>
            {estChef && (
              <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1 md:flex-wrap md:overflow-visible">
                <button type="button" onClick={() => setFiltreAgent(null)} className={`shrink-0 px-3 py-1 rounded-full text-xs font-medium border ${!filtreAgent ? "bg-slate-800 text-white border-slate-800" : "bg-white/60 border-white/70"}`}>Tous ({base0.length})</button>
                {equipe.map((m) => (
                  <button key={m.id} type="button" onClick={() => setFiltreAgent(filtreAgent === m.id ? null : m.id)} className={`shrink-0 px-3 py-1 rounded-full text-xs font-medium border ${filtreAgent === m.id ? "bg-blue-600 text-white border-blue-600" : "bg-white/60 border-white/70"}`}>
                    {m.prenom} ({base0.filter((x) => x.agent_id === m.id).length})
                  </button>
                ))}
              </div>
            )}
            <div className="grid gap-4 lg:grid-cols-3">
              {cols.map((col) => {
                const items = liste.filter(col.f);
                const visibles = plusMandats ? items : items.slice(0, LIM);
                return (
                  <div key={col.t} className={`rounded-2xl border-t-4 ${col.c} bg-white/40 p-3 space-y-2`}>
                    <div className="flex items-baseline justify-between">
                      <span className="font-semibold text-slate-800 text-sm">{col.i} {col.t} <span className="text-slate-500 font-normal">({items.length})</span></span>
                      <span className="text-xs text-slate-500">{formatEuro(items.reduce((t, m) => t + (Number(m.prix_affiche) || 0), 0))}</span>
                    </div>
                    {visibles.map((m) => {
                      const ag = membres.find((x) => x.id === m.agent_id);
                      return (
                        <Link key={m.id} to={`/detail/${m.id}`} className="block rounded-xl border border-white/70 bg-white/80 p-3 hover:shadow-md transition">
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-sm font-medium text-slate-800 leading-tight">{m.marque} {m.modele}</span>
                            <span className="text-sm font-bold text-slate-900 whitespace-nowrap">{formatEuro(Number(m.prix_affiche))}</span>
                          </div>
                          <div className="text-xs text-slate-500">{[m.annee, m.ville].filter(Boolean).join(" · ")}</div>
                          <div className="mt-2 flex items-center justify-between text-xs">
                            {estChef && ag ? <span className="inline-flex items-center gap-1"><span className="h-5 w-5 rounded-full bg-indigo-100 text-indigo-700 text-[10px] font-bold flex items-center justify-center">{ag.prenom[0]}{ag.nom[0]}</span>{ag.prenom}</span> : <span />}
                            <span className="text-slate-600">Com. {formatEuro(Number(m.commission_ttc))}</span>
                          </div>
                          <div className="mt-1 text-[11px] text-slate-400">Mandat {dateFr(m.date_mandat)}{m.date_vente ? ` · Vendu ${dateFr(m.date_vente)}` : ""}</div>
                        </Link>
                      );
                    })}
                    {items.length === 0 && <p className="text-xs text-slate-400 py-3 text-center">Aucun véhicule</p>}
                    {!plusMandats && items.length > LIM && <button type="button" onClick={() => setPlusMandats(true)} className="w-full text-xs text-blue-600 hover:underline pt-1">Voir les {items.length - LIM} autres</button>}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })()}

      {/* RDV du mois */}
      <div className="glass-card p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-semibold text-lg text-slate-800">Rendez-vous — {libelleMois(ref)} <span className="text-sm font-normal text-slate-500">({rdvMois.length})</span></h2>
          {rdvParType.map((x) => <span key={x.t} className="px-2 py-0.5 rounded-full text-xs bg-slate-100 text-slate-700">{TYPES_RDV[x.t]} : {x.n}</span>)}
        </div>
        <div className="space-y-2 max-h-96 overflow-y-auto">
          {rdvMois.slice(0, 40).map((x) => {
            const st = STATUTS_RDV[x.statut] ?? { l: x.statut, c: "bg-slate-100 text-slate-600" };
            return (
              <div key={x.id} className="rounded-xl bg-white/50 p-3 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium text-slate-800">{TYPES_RDV[x.type] ?? x.type} — {x.contacts?.nom_complet?.replace("[SIMU] ", "") ?? "Contact"}</span>
                  <span className={`px-2 py-0.5 rounded-full text-xs ${st.c}`}>{st.l}</span>
                  {estChef && <span className="text-xs text-slate-500">{nomAgent(x.agent_id)}</span>}
                  <span className="text-xs text-slate-500 ml-auto">{new Date(x.debut).toLocaleString("fr-FR", { weekday: "short", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}{x.lieu ? ` · ${x.lieu}` : ""}</span>
                </div>
                {x.compte_rendu && <p className="mt-1 text-slate-600">{x.compte_rendu}</p>}
              </div>
            );
          })}
          {rdvMois.length === 0 && <p className="text-sm glass-muted">Aucun rendez-vous ce mois-ci.</p>}
        </div>
      </div>
    </div>
  );
}
