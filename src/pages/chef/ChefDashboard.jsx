import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/supabaseClient";
import { useCurrentAgent } from "@/context/CurrentAgentContext";
import { useParametres } from "@/hooks/useParametres";
import { useTodos } from "@/hooks/useTodos";
import { fetchObjectifs, objectifActif } from "@/lib/gerant/objectifs";
import { baseHtDepuisCommissionSaisieTtc } from "@/lib/commission";
import BlocRelances from "@/components/assistants/BlocRelances";
import TodoCrmCard from "../dashboard/TodoCrmCard";

const VENDUS = ["Vendu", "Livré / garantie activée"];
const eur = (n) => (Number.isFinite(n) ? Math.round(n).toLocaleString("fr-FR") + " €" : "—");
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

function Jauge({ ratio, atteint }) {
  const r = 70, c = 2 * Math.PI * r, p = Math.max(0, Math.min(1, ratio));
  return (
    <div className="relative w-44 h-44 shrink-0">
      <svg viewBox="0 0 180 180" className="w-full h-full -rotate-90">
        <circle cx="90" cy="90" r={r} fill="none" stroke="#e2e8f0" strokeWidth="14" />
        <circle cx="90" cy="90" r={r} fill="none" stroke={atteint ? "#10b981" : "#38bdf8"} strokeWidth="14" strokeLinecap="round" strokeDasharray={`${c * p} ${c}`} style={{ transition: "stroke-dasharray .8s ease" }} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <div className="text-3xl font-extrabold text-slate-800">{Math.round(ratio * 100)} %</div>
        <div className="text-xs glass-muted">de l'objectif équipe</div>
      </div>
    </div>
  );
}

export default function ChefDashboard() {
  const { agent, session } = useCurrentAgent();
  const params = useParametres();
  const todos = useTodos(session?.user?.id);
  const [equipe, setEquipe] = useState([]);
  const [mandats, setMandats] = useState([]);
  const [objAgents, setObjAgents] = useState([]);
  const [objGlobaux, setObjGlobaux] = useState([]);
  const [bilans, setBilans] = useState([]);
  const [dormants, setDormants] = useState(0);
  const [pret, setPret] = useState(false);

  const now = new Date();
  const debut = iso(new Date(now.getFullYear(), now.getMonth(), 1));
  const fin = iso(new Date(now.getFullYear(), now.getMonth() + 1, 1));
  const joursMois = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const jour = now.getDate();
  const restants = joursMois - jour + 1;
  const hier = iso(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
  const aujourdhui = iso(now);

  useEffect(() => {
    if (!agent?.id) return;
    let off = false;
    (async () => {
      const { data: ag } = await supabase.from("agents").select("id, prenom, nom, statut_contrat, actif").eq("superviseur_id", agent.id).eq("role", "commercial").eq("actif", true).order("prenom");
      const ids = (ag ?? []).map((a) => a.id);
      if (!ids.length) { if (!off) { setEquipe([]); setPret(true); } return; }
      const [m, o, g, b, dor] = await Promise.all([
        supabase.from("mandats").select("id, agent_id, statut, commission_ttc, date_vente").in("agent_id", ids).in("statut", VENDUS).gte("date_vente", debut).lt("date_vente", fin),
        supabase.from("objectifs_agents").select("agent_id, ca_cible").eq("mois", debut).in("agent_id", ids),
        fetchObjectifs().catch(() => []),
        supabase.from("bilans_journaliers").select("agent_id, jour, travaille").in("agent_id", ids).gte("jour", hier),
        supabase.from("v_mandats_dormants").select("mandat_id", { count: "exact", head: true }).in("agent_id", ids),
      ]);
      if (off) return;
      setEquipe(ag); setMandats(m.data ?? []); setObjAgents(o.data ?? []); setObjGlobaux(g); setBilans(b.data ?? []); setDormants(dor.count ?? 0); setPret(true);
    })();
    return () => { off = true; };
  }, [agent?.id, debut, fin, hier]);

  const d = useMemo(() => {
    const lignes = equipe.map((a) => {
      const mm = mandats.filter((m) => m.agent_id === a.id);
      const ca = mm.reduce((t, m) => t + baseHtDepuisCommissionSaisieTtc(m.commission_ttc), 0);
      const glob = objectifActif(objGlobaux, a.statut_contrat ?? null) ?? objectifActif(objGlobaux, null);
      const cible = Number(objAgents.find((o) => o.agent_id === a.id)?.ca_cible) || Number(glob?.ca_cible) || Number(params.objectif_ca_ht_defaut) || 0;
      const bAuj = bilans.some((x) => x.agent_id === a.id && x.jour === aujourdhui);
      const bHier = bilans.some((x) => x.agent_id === a.id && x.jour === hier);
      return { a, ventes: mm.length, ca, cible, bAuj, bHier };
    });
    const ca = lignes.reduce((t, l) => t + l.ca, 0);
    const cible = lignes.reduce((t, l) => t + l.cible, 0);
    const atteint = cible > 0 && ca >= cible;
    const taux = atteint ? params.taux_chef_objectif : params.taux_chef_base;
    return { lignes, ca, cible, atteint, prime: (ca * taux) / 100, primeSiAtteint: (Math.max(ca, cible) * params.taux_chef_objectif) / 100, taux };
  }, [equipe, mandats, objAgents, objGlobaux, bilans, params, aujourdhui, hier]);

  const sansBilanHier = d.lignes.filter((l) => !l.bHier);
  const suggestions = [
    sansBilanHier.length > 0 && { key: "bilans", texte: `${sansBilanHier.length} commercial${sansBilanHier.length > 1 ? "aux n'ont" : " n'a"} pas rempli son bilan d'hier`, to: "/equipe/bilans" },
    dormants > 0 && { key: "dormants", texte: `${dormants} mandat${dormants > 1 ? "s" : ""} sans mouvement depuis un moment`, to: "/equipe/commerciaux" },
  ].filter(Boolean);

  const ratio = d.cible ? d.ca / d.cible : 0;
  const debutMois = jour <= 7;

  return (
    <div className="glass-page w-full">
      <div className="glass-page-inner w-full space-y-5">
        <div>
          <h1 className="glass-heading">Salut <span className="glass-heading-accent">{agent?.prenom || "toi"}</span> 👋</h1>
          <p className="text-sm glass-muted">Ton équipe · {now.toLocaleDateString("fr-FR", { month: "long", year: "numeric" })} · jour {jour} sur {joursMois}</p>
        </div>

        <section className="glass-card p-5">
          <div className="flex flex-col sm:flex-row items-center gap-6">
            <Jauge ratio={ratio} atteint={d.atteint} />
            <div className="flex-1 w-full space-y-3">
              <h2 className="font-semibold text-lg text-slate-800">Objectif de l'équipe</h2>
              <div><span className="text-3xl font-extrabold text-slate-900">{eur(d.ca)}</span><span className="text-lg glass-muted"> / {eur(d.cible)} de CA HT</span></div>
              <p className="text-sm text-slate-700">
                {d.atteint ? "Objectif d'équipe atteint : ta prime passe au taux supérieur 🎯"
                  : debutMois ? `Le mois commence : il reste ${restants} jours à l'équipe pour viser ${eur(d.cible)}.`
                  : `Il reste ${restants} jours et ${eur(d.cible - d.ca)} de CA HT à l'équipe pour atteindre l'objectif.`}
              </p>
              <div className="grid grid-cols-2 gap-3 pt-1">
                <div className="rounded-xl bg-emerald-50 p-3"><div className="text-xs text-emerald-800">Ta prime actuelle ({String(d.taux).replace(".", ",")} % du CA HT équipe)</div><div className="text-xl font-extrabold text-emerald-800">{eur(d.prime)}</div></div>
                {!d.atteint && <div className="rounded-xl bg-slate-100 p-3"><div className="text-xs text-slate-600">Si l'équipe atteint l'objectif ({String(params.taux_chef_objectif).replace(".", ",")} %)</div><div className="text-xl font-extrabold text-slate-800">{eur(d.primeSiAtteint)}</div></div>}
              </div>
            </div>
          </div>
        </section>

        <BlocRelances titre="Relances de l'équipe et les miennes" />

        <section>
          <div className="flex items-baseline justify-between mb-2">
            <h2 className="font-semibold text-lg text-slate-800">Mon équipe</h2>
            <Link to="/equipe/bilans" className="text-sm text-blue-600 hover:underline">Bilans et KPI →</Link>
          </div>
          {pret && d.lignes.length === 0 && <div className="glass-card p-4 text-sm glass-muted">Aucun commercial dans ton équipe pour l'instant.</div>}
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {d.lignes.map((l) => {
              const r = l.cible ? l.ca / l.cible : 0;
              return (
                <Link key={l.a.id} to={`/equipe/${l.a.id}`} className="glass-card p-4 block hover:shadow-lg transition space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-800">{l.a.prenom} {l.a.nom}</span>
                    <span className={`text-xs px-2 py-0.5 rounded-full ${l.bAuj ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-600"}`}>{l.bAuj ? "Bilan fait ✔" : "Bilan : pas encore"}</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-200 overflow-hidden"><div className={`h-full ${r >= 1 ? "bg-emerald-500" : "bg-sky-400"}`} style={{ width: `${Math.min(100, r * 100)}%` }} /></div>
                  <div className="text-sm text-slate-700"><strong>{eur(l.ca)}</strong> <span className="glass-muted">/ {eur(l.cible)} · {l.ventes} vente{l.ventes > 1 ? "s" : ""}</span></div>
                </Link>
              );
            })}
          </div>
        </section>

        <div className="grid md:grid-cols-2 gap-4">
          <TodoCrmCard todos={todos.todos} suggestions={suggestions} loading={todos.loading} onAdd={todos.onAdd} onToggle={todos.onToggle} onDelete={todos.onDelete} onEdit={todos.onEdit} />
          <div className="glass-card p-5 space-y-2">
            <h3 className="font-semibold text-lg text-slate-800">Raccourcis</h3>
            {[["/equipe/bilans", "Bilans et KPI de l'équipe"], ["/equipe/commerciaux", "Mes commerciaux"], ["/equipe/archive", "Archive des véhicules"], ["/agenda", "Mon agenda"]].map(([to, l]) => (
              <Link key={to} to={to} className="flex justify-between text-sm text-slate-800 hover:text-blue-700 py-1.5 border-b border-white/40 last:border-0"><span>{l}</span><span>→</span></Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
