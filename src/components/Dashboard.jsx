import { useEffect, useMemo, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import ChefDashboard from "../pages/chef/ChefDashboard";
import { supabase } from "@/supabaseClient";
import { useMesVehicules } from "@/hooks/useMesVehicules";
import { Skeleton, PageSkeleton } from "@/components/ui/Skeleton";
import CountUp from "@/components/ui/CountUp";
import { useCurrentAgent } from "@/context/CurrentAgentContext";
import { useParametres } from "@/hooks/useParametres";
import { fetchObjectifs, objectifActif } from "@/lib/gerant/objectifs";
import {
  baseHtDepuisCommissionSaisieTtc,
  getCommissionCommercialeCumuleeDetail,
  TRANCHES_COMMISSION_COMMERCIALE,
} from "@/lib/commission";
import BlocRelances from "@/components/assistants/BlocRelances";
import TodoCrmCard from "../pages/dashboard/TodoCrmCard";
import AlertsCard from "../pages/dashboard/AlertsCard";
import ValidationPendingCard from "../pages/dashboard/ValidationPendingCard";

const VENDUS = ["Vendu", "Livré / garantie activée"];
const EN_COURS = ["Sous offre", "Paiement en séquestre"];
const EN_VENTE = ["Publié", "Mandat signé"];
const MOIS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];

const eur = (n) => (Number.isFinite(n) ? Math.round(n).toLocaleString("fr-FR") + " €" : "—");
const eur2 = (n) => (Number.isFinite(n) ? n.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €" : "—");
const isoJour = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const baseHt = (m) => baseHtDepuisCommissionSaisieTtc(m.commission_ttc);

const COULEURS = {
  vert: { fond: "bg-emerald-100 text-emerald-800", trait: "#10b981" },
  orange: { fond: "bg-amber-100 text-amber-800", trait: "#f59e0b" },
  rouge: { fond: "bg-rose-100 text-rose-800", trait: "#f43f5e" },
  bleu: { fond: "bg-sky-100 text-sky-800", trait: "#38bdf8" },
};

function Jauge({ ratio, couleur, children }) {
  const r = 70, c = 2 * Math.PI * r, p = Math.max(0, Math.min(1, ratio));
  return (
    <div className="relative w-44 h-44 shrink-0">
      <svg viewBox="0 0 180 180" className="w-full h-full -rotate-90">
        <circle cx="90" cy="90" r={r} fill="none" stroke="#e2e8f0" strokeWidth="14" />
        <circle cx="90" cy="90" r={r} fill="none" stroke={COULEURS[couleur].trait} strokeWidth="14" strokeLinecap="round"
          strokeDasharray={`${c * p} ${c}`} style={{ transition: "stroke-dasharray .8s ease" }} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>
    </div>
  );
}

function InfoTva() {
  const [ouvert, setOuvert] = useState(false);
  return (
    <span className="relative inline-block align-middle">
      <button type="button" onClick={() => setOuvert((o) => !o)} aria-label="Pourquoi mon chiffre d'affaires est plus petit que mes commissions affichées ?"
        className="ml-1 w-5 h-5 rounded-full bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs font-bold leading-5 text-center">?</button>
      {ouvert && (
        <>
          <span className="fixed inset-0 z-30" onClick={() => setOuvert(false)} />
          <span className="absolute z-40 left-0 top-7 w-72 sm:w-80 rounded-xl bg-white shadow-xl border p-4 text-sm text-slate-700 font-normal text-left space-y-2">
            <strong className="block text-slate-900">Pourquoi mon CA est plus petit que mes commissions affichées ?</strong>
            <span className="block">Les commissions affichées sur les véhicules sont en <strong>TTC</strong> : c'est ce que paie le client, TVA de 20 % comprise.</span>
            <span className="block">Ton chiffre d'affaires est calculé <strong>hors taxe</strong> : on retire simplement la TVA (÷ 1,20). Ce n'est pas une perte, la TVA est reversée à l'État.</span>
            <span className="block">Tu touches ensuite un pourcentage de ce chiffre d'affaires HT, selon le barème.</span>
            <span className="block rounded-lg bg-slate-100 p-2 text-xs">Exemple : 2 980 € TTC → 2 483 € de CA HT (497 € de TVA) → ta commission selon le barème.</span>
          </span>
        </>
      )}
    </span>
  );
}

function Pastille({ couleur, children }) {
  return <span className={`inline-block text-xs font-semibold px-2.5 py-1 rounded-full ${COULEURS[couleur].fond}`}>{children}</span>;
}

export function DashboardCommercial() {
  const { agent, session } = useCurrentAgent();
  const params = useParametres();
  const { mandats, isPending, isError, refetch } = useMesVehicules();
  const ok = !isPending;
  const userId = session?.user?.id ?? null;
  const [objectifCa, setObjectifCa] = useState(null);
  const [bilanFait, setBilanFait] = useState(null);
  const [rdvs, setRdvs] = useState([]);
  const [rappels, setRappels] = useState(0);

  // To-do
  const [todos, setTodos] = useState([]);
  const [loadingTodos, setLoadingTodos] = useState(false);

  const maintenant = new Date();
  const debutMois = isoJour(new Date(maintenant.getFullYear(), maintenant.getMonth(), 1));
  const finMois = isoJour(new Date(maintenant.getFullYear(), maintenant.getMonth() + 1, 1));
  const joursDuMois = new Date(maintenant.getFullYear(), maintenant.getMonth() + 1, 0).getDate();
  const jourCourant = maintenant.getDate();
  const joursRestants = joursDuMois - jourCourant + 1;

  useEffect(() => {
    if (!userId) return;
    setLoadingTodos(true);
    supabase.from("todos").select("*").eq("user_id", userId).order("created_at", { ascending: true })
      .then(({ data, error }) => { if (!error) setTodos(data ?? []); setLoadingTodos(false); });
  }, [userId]);

  useEffect(() => {
    if (!agent?.id) return;
    let annule = false;
    (async () => {
      const aujourdhui = isoJour(new Date());
      const [perso, globaux, bilan, rdv, rap] = await Promise.all([
        supabase.from("objectifs_agents").select("ca_cible, mois").eq("agent_id", agent.id).eq("mois", debutMois).maybeSingle(),
        fetchObjectifs().catch(() => []),
        supabase.from("bilans_journaliers").select("id").eq("agent_id", agent.id).eq("jour", aujourdhui).maybeSingle(),
        supabase.from("rdv").select("id, debut, type, lieu, contact:contact_id (nom_complet)").eq("agent_id", agent.id).gte("debut", new Date().toISOString()).order("debut").limit(3),
        supabase.from("contacts").select("id", { count: "exact", head: true }).in("prospect_statut", ["contacte_a_rappeler", "injoignable"]).lt("date_rappel", new Date().toISOString()),
      ]);
      if (annule) return;
      const glob = objectifActif(globaux, agent.statut_contrat ?? null) ?? objectifActif(globaux, null);
      setObjectifCa(Number(perso.data?.ca_cible) || Number(glob?.ca_cible) || Number(params.objectif_ca_ht_defaut) || null);
      setBilanFait(!!bilan.data);
      setRdvs(rdv.data ?? []);
      setRappels(rap.count ?? 0);
    })();
    return () => { annule = true; };
  }, [agent?.id, agent?.statut_contrat, debutMois, params.objectif_ca_ht_defaut]);

  const d = useMemo(() => {
    const vendusMois = mandats.filter((m) => VENDUS.includes(m.statut) && m.date_vente && String(m.date_vente).slice(0, 10) >= debutMois && String(m.date_vente).slice(0, 10) < finMois);
    const coursRows = mandats.filter((m) => EN_COURS.includes(m.statut));
    const venteRows = mandats.filter((m) => EN_VENTE.includes(m.statut));
    const somme = (rows, f) => rows.reduce((t, r) => t + f(r), 0);
    const ttc = somme(vendusMois, (m) => Number(m.commission_ttc) || 0);
    const ca = somme(vendusMois, baseHt);
    const caCours = somme(coursRows, baseHt);
    const caVente = somme(venteRows, baseHt);
    const paie = getCommissionCommercialeCumuleeDetail(ca);
    const paiePotentielle = getCommissionCommercialeCumuleeDetail(ca + caCours);
    // 6 derniers mois
    const mois = [];
    for (let i = 5; i >= 0; i--) {
      const dt = new Date(maintenant.getFullYear(), maintenant.getMonth() - i, 1);
      const a = isoJour(dt), b = isoJour(new Date(dt.getFullYear(), dt.getMonth() + 1, 1));
      const v = somme(mandats.filter((m) => VENDUS.includes(m.statut) && m.date_vente && String(m.date_vente).slice(0, 10) >= a && String(m.date_vente).slice(0, 10) < b), baseHt);
      mois.push({ label: MOIS[dt.getMonth()], v, courant: i === 0 });
    }
    // prochain palier
    const palier = TRANCHES_COMMISSION_COMMERCIALE.find((t) => ca <= t.max && t.max !== Infinity);
    const idx = TRANCHES_COMMISSION_COMMERCIALE.findIndex((t) => ca <= t.max);
    const tauxActuel = idx >= 0 ? TRANCHES_COMMISSION_COMMERCIALE[idx].rate : 0.15;
    const suivant = palier && idx + 1 < TRANCHES_COMMISSION_COMMERCIALE.length ? { reste: Math.ceil(palier.max + 0.01 - ca), taux: TRANCHES_COMMISSION_COMMERCIALE[idx + 1].rate } : null;
    const moisPrecedent = mois[mois.length - 2]?.v ?? 0;
    return { moisPrecedent, vendusMois, coursRows, venteRows, ttc, ca, caCours, caVente, paie, paiePotentielle, mois, tauxActuel, suivant };
  }, [mandats, debutMois, finMois]);

  const cible = objectifCa;
  const ratio = cible ? d.ca / cible : 0;
  const attendu = cible ? cible * (jourCourant / joursDuMois) : 0;
  const debutDeMois = jourCourant <= 7;
  // Ton toujours positif : jamais de rouge ni de "en retard".
  let etat = { c: "bleu", t: "C'est parti 💪" };
  if (cible && d.ca >= cible) etat = { c: "vert", t: "Objectif atteint 🎯" };
  else if (!debutDeMois && cible && d.ca >= attendu) etat = { c: "vert", t: "Bon rythme" };
  else if (!debutDeMois) etat = { c: "bleu", t: "En route" };
  const parJour = cible && d.ca < cible ? (cible - d.ca) / Math.max(1, joursRestants) : 0;
  const net = (brut) => brut * (1 - (Number(params.taux_charges_commercial) || 0) / 100);
  const maxMois = Math.max(1, ...d.mois.map((m) => m.v), cible || 0);

  const todoHandlers = {
    onAdd: async (text, echeance) => {
      if (!text.trim() || !userId) return;
      const { data, error } = await supabase.from("todos").insert([{ text, done: false, user_id: userId, echeance: echeance || null }]).select();
      if (!error && data) setTodos((p) => [...p, ...data]);
    },
    onToggle: async (id, done) => {
      const { error } = await supabase.from("todos").update({ done: !done, done_at: done ? null : new Date().toISOString() }).eq("id", id);
      if (!error) setTodos((p) => p.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));
    },
    onDelete: async (id) => {
      const { error } = await supabase.from("todos").delete().eq("id", id);
      if (!error) setTodos((p) => p.filter((t) => t.id !== id));
    },
    onEdit: async (id, text) => {
      if (!text.trim()) return;
      const { error } = await supabase.from("todos").update({ text }).eq("id", id);
      if (!error) setTodos((p) => p.map((t) => (t.id === id ? { ...t, text } : t)));
    },
  };

  const suggestions = [
    bilanFait === false && { key: "bilan", texte: "Remplir le bilan du jour", to: "/bilan" },
    rappels > 0 && { key: "rappels", texte: `Rappeler ${rappels} contact${rappels > 1 ? "s" : ""} en retard`, to: "/prospection" },
    ...rdvs.filter((r) => new Date(r.debut).toDateString() === new Date().toDateString()).map((r) => ({ key: r.id, texte: `RDV à ${new Date(r.debut).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })} — ${r.contact?.nom_complet ?? r.type ?? "rendez-vous"}`, to: "/agenda" })),
  ].filter(Boolean);

  const dateTexte = maintenant.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });

  return (
    <div className="glass-page w-full">
      <div className="glass-page-inner w-full space-y-5">
        <div>
          <h1 className="glass-heading">Salut <span className="glass-heading-accent">{agent?.prenom || "toi"}</span> 👋</h1>
          <p className="text-sm glass-muted capitalize">{dateTexte} · jour {jourCourant} sur {joursDuMois}</p>
        </div>

        {/* OBJECTIF DU MOIS */}
        <section className="glass-card p-5">
          <div className="flex flex-col sm:flex-row items-center gap-6">
            <Jauge ratio={ratio} couleur={etat.c}>
              <div className="text-3xl font-extrabold text-slate-800">{cible ? Math.round(ratio * 100) : "—"}{cible ? " %" : ""}</div>
              <div className="text-xs glass-muted">de l'objectif</div>
            </Jauge>
            <div className="flex-1 w-full space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-semibold text-lg text-slate-800">Mon objectif du mois</h2>
                {cible && <Pastille couleur={etat.c}>{etat.t}</Pastille>}
              </div>
              <div className="text-slate-700">
                <span className="text-3xl font-extrabold text-slate-900"><CountUp value={d.ca} format={eur} /></span>
                {cible ? <span className="text-lg glass-muted"> / {eur(cible)} de chiffre d'affaires HT</span> : <span className="glass-muted"> de chiffre d'affaires HT (aucun objectif défini)</span>}<InfoTva />
              </div>
              {cible && d.ca < cible && debutDeMois && (
                <p className="text-sm text-slate-700">
                  Un nouveau mois commence : tout est encore possible. Il reste <strong>{joursRestants} jours</strong> pour viser <strong>{eur(cible)}</strong>.
                  {d.moisPrecedent > 0 && <> Le mois dernier, tu as réalisé <strong>{eur(d.moisPrecedent)}</strong> de CA HT.</>}
                </p>
              )}
              {cible && d.ca < cible && !debutDeMois && (
                <p className="text-sm text-slate-700">
                  Il reste <strong>{joursRestants} jours</strong> et <strong>{eur(cible - d.ca)}</strong> de CA HT pour atteindre l'objectif, soit environ <strong>{eur(parJour)}</strong> par jour.
                </p>
              )}
              {cible && d.ca >= cible && <p className="text-sm text-emerald-700 font-medium">Objectif atteint : tout ce que tu vends maintenant est un bonus.</p>}
              <p className="text-sm glass-muted">{d.vendusMois.length} vente{d.vendusMois.length > 1 ? "s" : ""} ce mois-ci · {d.coursRows.length} en cours de vente</p>
            </div>
          </div>
        </section>

        {/* MA COMMISSION */}
        <section>
          <div className="glass-card p-5 space-y-3">
            <h2 className="font-semibold text-lg text-slate-800">Ma commission du mois</h2>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-emerald-50 p-3">
                <div className="text-xs text-emerald-800">Brut</div>
                <div className="text-2xl font-extrabold text-emerald-800"><CountUp value={d.paie.total} format={eur2} /></div>
              </div>
              <div className="rounded-xl bg-slate-100 p-3">
                <div className="text-xs text-slate-600">Net estimé</div>
                <div className="text-2xl font-extrabold text-slate-800"><CountUp value={net(d.paie.total)} format={eur2} /></div>
              </div>
            </div>
            <p className="text-xs glass-muted">Net = brut moins environ {String(params.taux_charges_commercial).replace(".", ",")} % de charges (estimation).</p>
            <div className="text-sm text-slate-700 space-y-1">
              <div>Taux actuel : <strong>{Math.round(d.tauxActuel * 100)} %</strong> de ton chiffre d'affaires HT (barème progressif).</div>
              {d.suivant && <div>Encore <strong>{eur(d.suivant.reste)}</strong> de CA HT pour passer à <strong>{Math.round(d.suivant.taux * 100)} %</strong> sur la tranche suivante.</div>}
              {d.caCours > 0 && <div className="text-emerald-700">Si les ventes en cours se concluent : <strong>{eur(d.paiePotentielle.total)}</strong> brut ({eur(net(d.paiePotentielle.total))} net).</div>}
            </div>
            <Link to="/facturation" className="text-sm text-blue-600 hover:underline">Voir le détail de mes commissions →</Link>
          </div>

        </section>

        {/* PIPELINE */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[
            { t: "En vente", n: d.venteRows.length, ca: d.caVente, c: "#38bdf8", s: "Mandats signés et publiés", to: "/list" },
            { t: "En cours de vente", n: d.coursRows.length, ca: d.caCours, c: "#fbbf24", s: "Sous offre ou paiement en séquestre", to: "/list" },
            { t: "Vendus ce mois", n: d.vendusMois.length, ca: d.ca, c: "#10b981", s: "Ventes conclues", to: "/list" },
          ].map((x) => (
            <Link key={x.t} to={x.to} className="glass-card p-4 block hover:shadow-lg transition">
              <div className="flex items-center gap-2 text-xs glass-muted"><i className="w-2.5 h-2.5 rounded-full inline-block" style={{ background: x.c }} />{x.t}</div>
              <div className="text-3xl font-extrabold text-slate-800"><CountUp value={x.n} /></div>
              <div className="text-sm text-slate-700"><CountUp value={x.ca} format={eur} /> de CA HT</div>
              <div className="text-xs glass-muted">{x.s}</div>
            </Link>
          ))}
        </section>

        {/* AUJOURD'HUI */}
        <section className="grid md:grid-cols-3 gap-4">
          <div className="glass-card p-4 space-y-2">
            <h3 className="font-semibold text-slate-800">Bilan du jour</h3>
            {bilanFait === null ? <p className="text-sm glass-muted">…</p> : bilanFait ? <Pastille couleur="vert">Rempli ✔</Pastille> : <Pastille couleur="orange">À remplir ce soir</Pastille>}
            <div><Link to="/bilan" className="text-sm text-blue-600 hover:underline">{bilanFait ? "Modifier mon bilan" : "Remplir mon bilan"} →</Link></div>
          </div>
          <div className="glass-card p-4 space-y-2">
            <h3 className="font-semibold text-slate-800">Prochains rendez-vous</h3>
            {rdvs.length === 0 ? <p className="text-sm glass-muted">Aucun rendez-vous à venir.</p> : (
              <ul className="text-sm space-y-1">
                {rdvs.map((r) => (
                  <li key={r.id}><strong>{new Date(r.debut).toLocaleString("fr-FR", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</strong> — {r.contact?.nom_complet ?? r.type ?? "RDV"}{r.lieu ? ` · ${r.lieu}` : ""}</li>
                ))}
              </ul>
            )}
            <Link to="/agenda" className="text-sm text-blue-600 hover:underline">Mon agenda →</Link>
          </div>
          <div className="glass-card p-4 space-y-2">
            <h3 className="font-semibold text-slate-800">Rappels en retard</h3>
            {rappels > 0 ? <Pastille couleur="orange">{rappels} contact{rappels > 1 ? "s" : ""} à rappeler</Pastille> : <Pastille couleur="vert">Aucun rappel en retard</Pastille>}
            <div><Link to="/prospection" className="text-sm text-blue-600 hover:underline">Ma prospection →</Link></div>
          </div>
        </section>

        <BlocRelances />

        {/* 6 MOIS */}
        <section className="glass-card p-5">
          <h2 className="font-semibold text-lg text-slate-800 mb-3">Mon chiffre d'affaires HT, 6 derniers mois</h2>
          <div className="flex items-end gap-3 h-40">
            {d.mois.map((m) => (
              <div key={m.label} className="flex-1 flex flex-col items-center justify-end h-full">
                <div className="text-xs text-slate-600 mb-1">{m.v > 0 ? eur(m.v) : ""}</div>
                <div className={`w-full rounded-t-lg ${m.courant ? "bg-emerald-500" : "bg-slate-300"}`} style={{ height: `${Math.max(2, (m.v / maxMois) * 100)}%`, transition: "height .6s" }} />
                <div className={`text-xs mt-1 ${m.courant ? "font-bold text-emerald-700" : "glass-muted"}`}>{m.label}</div>
              </div>
            ))}
          </div>
          {cible && <p className="text-xs glass-muted mt-2">Objectif mensuel : {eur(cible)} de CA HT.</p>}
        </section>

        <ValidationPendingCard mandats={mandats} />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <TodoCrmCard todos={todos} suggestions={suggestions} loading={loadingTodos} {...todoHandlers} />
          <AlertsCard mandats={mandats} />
        </div>
        {!ok && <Skeleton className="h-24 w-full" />}
        {isError && (
          <div className="text-sm text-red-600" role="alert">
            Impossible de charger vos véhicules.{" "}
            <button type="button" className="underline" onClick={() => refetch()}>Réessayer</button>
          </div>
        )}
      </div>
    </div>
  );
}

/** Le chef de secteur est aussi un commercial : il voit sa propre activité en plus de son équipe. */
function ChefDashboardAvecPerso() {
  const [onglet, setOnglet] = useState("equipe");
  return (
    <div>
      <div className="glass-page pb-0"><div className="glass-page-inner pb-0 flex gap-2">
        {[["equipe", "Mon équipe"], ["perso", "Mon activité de commercial"]].map(([v, l]) => (
          <button key={v} onClick={() => setOnglet(v)} className={`px-4 py-1.5 rounded-xl text-sm font-medium ${onglet === v ? "bg-slate-800 text-white" : "bg-white/60 text-slate-700"}`}>{l}</button>
        ))}
      </div></div>
      {onglet === "equipe" ? <ChefDashboard /> : <DashboardCommercial />}
    </div>
  );
}

/** Aiguillage par rôle : le commercial, le chef de secteur et le gérant n'ont pas les mêmes objectifs. */
export default function Dashboard() {
  const { agent, loading, isGerant, isChef } = useCurrentAgent();
  if (loading || !agent) return <PageSkeleton />;
  if (isGerant) return <Navigate to="/gerant" replace />;
  if (isChef) return <ChefDashboardAvecPerso />;
  return <DashboardCommercial />;
}
