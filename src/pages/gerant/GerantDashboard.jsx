import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/supabaseClient";
import { useFacturation } from "@/hooks/useFacturation";
import { fetchObjectifs, objectifActif } from "@/lib/gerant/objectifs";
import PeriodSelector from "@/components/gerant/PeriodSelector";
import PotentielMois from "@/components/gerant/PotentielMois";
import { formatEuro } from "@/utils/formatEuro";
import { useCurrentAgent } from "@/context/CurrentAgentContext";
import { useTodos } from "@/hooks/useTodos";
import BlocRelances from "@/components/assistants/BlocRelances";
import TodoCrmCard from "@/pages/dashboard/TodoCrmCard";

const STATUTS = [
  { key: "VDI", label: "VDI" },
  { key: "CDI_essai", label: "CDI période d'essai" },
  { key: "CDI_confirme", label: "CDI confirmé" },
];

export default function GerantDashboard() {
  const { agent, session } = useCurrentAgent();
  const todos = useTodos(session?.user?.id);
  const [aTraiter, setATraiter] = useState({ leads: 0, candidatures: 0, dormants: 0, bilansManquants: 0 });
  const [period, setPeriod] = useState(null);
  const [objectifs, setObjectifs] = useState([]);
  const [agents, setAgents] = useState([]);
  const [ventesAnnee, setVentesAnnee] = useState(0);
  const [queue, setQueue] = useState([]);
  const [loadingAux, setLoadingAux] = useState(true);

  const { totals, isLoading: loadingFacturation } = useFacturation(
    period?.start ?? "1970-01-01",
    period?.end ?? "1970-01-02",
    undefined,
    true
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoadingAux(true);
      const [objs, agentsRes, queueRes] = await Promise.all([
        fetchObjectifs(),
        supabase.from("agents").select("id, prenom, nom, role, statut_contrat, actif"),
        supabase
          .from("mandats")
          .select("id, marque, modele, prix_net_vendeur, commission_ttc, validation_requise")
          .eq("validation_requise", true)
          .is("validated_at", null),
      ]);
      if (cancelled) return;
      setObjectifs(objs);
      setAgents(agentsRes.data ?? []);
      setQueue(queueRes.data ?? []);
      setLoadingAux(false);
    })();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    let off = false;
    const hier = new Date(); hier.setDate(hier.getDate() - 1);
    const hierIso = `${hier.getFullYear()}-${String(hier.getMonth() + 1).padStart(2, "0")}-${String(hier.getDate()).padStart(2, "0")}`;
    (async () => {
      const [l, c, d, b, a] = await Promise.all([
        supabase.from("demandes_contact").select("id", { count: "exact", head: true }).is("commercial_id", null),
        supabase.from("candidatures").select("id", { count: "exact", head: true }).eq("statut", "nouveau"),
        supabase.from("v_mandats_dormants").select("mandat_id", { count: "exact", head: true }),
        supabase.from("bilans_journaliers").select("agent_id").eq("jour", hierIso),
        supabase.from("agents").select("id").eq("role", "commercial").eq("actif", true),
      ]);
      if (off) return;
      const fait = new Set((b.data ?? []).map((x) => x.agent_id));
      setATraiter({ leads: l.count ?? 0, candidatures: c.count ?? 0, dormants: d.count ?? 0, bilansManquants: (a.data ?? []).filter((x) => !fait.has(x.id)).length });
    })();
    return () => { off = true; };
  }, []);

  useEffect(() => {
    if (!period) return;
    const yearStart = `${new Date(period.start).getFullYear()}-01-01`;
    supabase
      .from("mandats")
      .select("id", { count: "exact", head: true })
      .not("date_vente", "is", null)
      .gte("date_vente", yearStart)
      .lt("date_vente", period.end)
      .then(({ count }) => setVentesAnnee(count ?? 0));
  }, [period]);


  const effectifsParStatut = STATUTS.map((s) => ({
    ...s,
    count: agents.filter((a) => a.actif && a.statut_contrat === s.key).length,
  }));
  const actifsTotal = agents.filter((a) => a.actif && a.role === "commercial").length;

  const validateMandat = async (id) => {
    const { data: { session } } = await supabase.auth.getSession();
    const { data: agent } = await supabase.from("agents").select("id").eq("user_id", session?.user?.id).maybeSingle();
    await supabase.from("mandats").update({
      validated_by: agent?.id ?? null,
      validated_at: new Date().toISOString(),
    }).eq("id", id);
    setQueue((q) => q.filter((m) => m.id !== id));
  };

  return (
    <div className="glass-page glass-page-inner space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="glass-heading">Salut <span className="glass-heading-accent">{agent?.prenom ?? ""}</span> 👋</h1>
          <p className="text-sm glass-muted">Pilotage de CarActif : gestion, suivi et équipe.</p>
        </div>
        <PeriodSelector onChange={setPeriod} />
      </div>

      <section className="glass-card p-5">
        <h2 className="font-semibold text-lg text-slate-800 mb-3">À traiter</h2>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          {[
            { n: queue.length, l: "mandats à valider", to: null },
            { n: aTraiter.leads, l: "demandes du site non attribuées", to: "/gerant/leads" },
            { n: aTraiter.candidatures, l: "nouvelles candidatures", to: "/gerant/candidatures" },
            { n: aTraiter.bilansManquants, l: "bilans d'hier non remplis", to: "/gerant/bilans" },
            { n: aTraiter.dormants, l: "mandats sans mouvement", to: "/gerant/mandats" },
          ].map((x) => {
            const C = x.to ? Link : "div";
            return (
              <C key={x.l} {...(x.to ? { to: x.to } : {})} className="rounded-xl bg-white/70 p-3 block hover:bg-white transition">
                <div className={`text-2xl font-extrabold ${x.n > 0 ? "text-slate-900" : "text-emerald-600"}`}>{x.n > 0 ? x.n : "✔"}</div>
                <div className="text-xs glass-muted">{x.l}</div>
              </C>
            );
          })}
        </div>
      </section>

      <section className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="glass-kpi items-start text-left">
          <div className="text-xs glass-muted">CA HT {period?.granularity ?? "période"}</div>
          <div className="text-xl font-semibold text-slate-800">{formatEuro(totals.totalCaHt)}</div>
        </div>
        <div className="glass-kpi items-start text-left">
          <div className="text-xs glass-muted">Ventes {period?.granularity ?? "période"}</div>
          <div className="text-xl font-semibold text-slate-800">{totals.nbVentes}</div>
          <div className="text-xs glass-muted mt-1">{ventesAnnee} depuis janvier</div>
        </div>
        <div className="glass-kpi items-start text-left">
          <div className="text-xs glass-muted">Commerciaux actifs</div>
          <div className="text-xl font-semibold text-slate-800">{actifsTotal}</div>
          <div className="text-xs glass-muted mt-1">{effectifsParStatut.map((s) => `${s.label}: ${s.count}`).join(" · ")}</div>
        </div>
        <div className="glass-kpi items-start text-left">
          <div className="text-xs glass-muted">Commissions versées aux commerciaux (brut)</div>
          <div className="text-xl font-semibold text-slate-800">{formatEuro(totals.totalCommissionCommercialeHt)}</div>
        </div>
      </section>

      <PotentielMois period={period} />

      <div className="glass-card p-4 space-y-3">
        <h2 className="font-semibold text-lg text-slate-800">Mandats en attente de validation</h2>
        <p className="text-sm glass-muted">
          Commission saisie hors barème recommandé — nécessite un arbitrage.
        </p>
        {queue.length === 0 ? (
          <p className="text-sm glass-muted py-2">Rien en attente. 👍</p>
        ) : (
          <ul className="divide-y divide-white/30">
            {queue.map((m) => (
              <li key={m.id} className="flex items-center justify-between gap-3 py-2">
                <div className="min-w-0">
                  <Link to={`/detail/${m.id}`} className="font-medium text-slate-800 hover:underline">
                    {m.marque} {m.modele}
                  </Link>
                  <div className="text-xs glass-muted">
                    Prix net {formatEuro(m.prix_net_vendeur)} · Commission saisie {formatEuro(m.commission_ttc)}
                  </div>
                </div>
                <button className="glass-btn-secondary text-sm px-3 py-1.5" onClick={() => validateMandat(m.id)}>
                  Valider
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <BlocRelances titre="Relances de toute l'équipe" to="/prospection?onglet=priorites" />

      <TodoCrmCard todos={todos.todos} loading={todos.loading} onAdd={todos.onAdd} onToggle={todos.onToggle} onDelete={todos.onDelete} onEdit={todos.onEdit}
        suggestions={[
          aTraiter.leads > 0 && { key: "l", texte: `Attribuer ${aTraiter.leads} demande${aTraiter.leads > 1 ? "s" : ""} du site`, to: "/gerant/leads" },
          aTraiter.candidatures > 0 && { key: "c", texte: `Répondre à ${aTraiter.candidatures} candidature${aTraiter.candidatures > 1 ? "s" : ""}`, to: "/gerant/candidatures" },
        ].filter(Boolean)} />

      {(loadingFacturation || loadingAux) && (
        <p className="text-sm glass-muted">Chargement…</p>
      )}
    </div>
  );
}
