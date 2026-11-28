import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/supabaseClient";
import { formatEuro } from "@/utils/formatEuro";

const VENDUS = ["Vendu", "Livré / garantie activée"];
const EN_COURS = ["Sous offre", "Paiement en séquestre"];
const A_VENDRE = ["Publié", "Mandat signé"];

const somme = (rows, f) => rows.reduce((t, r) => t + (Number(r[f]) || 0), 0);
const bloc = (rows) => ({ n: rows.length, valeur: somme(rows, "prix_affiche"), commission: somme(rows, "commission_ttc") });

/** Entrées d'argent du mois : vendu sur la période, en cours de vente, stock à vendre. */
export default function PotentielMois({ period }) {
  const [mandats, setMandats] = useState([]);
  const [agents, setAgents] = useState({});
  const [ok, setOk] = useState(false);

  useEffect(() => {
    let annule = false;
    (async () => {
      const [m, a] = await Promise.all([
        supabase.from("mandats").select("id, statut, prix_affiche, commission_ttc, date_vente, agent_id, marque, modele")
          .in("statut", [...VENDUS, ...EN_COURS, ...A_VENDRE]),
        supabase.from("agents").select("id, prenom, nom"),
      ]);
      if (annule) return;
      setMandats(m.data ?? []);
      setAgents(Object.fromEntries((a.data ?? []).map((x) => [x.id, `${x.prenom} ${x.nom}`])));
      setOk(true);
    })();
    return () => { annule = true; };
  }, []);

  const data = useMemo(() => {
    if (!period) return null;
    const vendus = mandats.filter((m) => VENDUS.includes(m.statut) && m.date_vente && m.date_vente >= period.start && m.date_vente < period.end);
    const cours = mandats.filter((m) => EN_COURS.includes(m.statut));
    const stock = mandats.filter((m) => A_VENDRE.includes(m.statut));
    const b = { vendu: bloc(vendus), cours: bloc(cours), stock: bloc(stock) };
    const total = b.vendu.commission + b.cours.commission + b.stock.commission;
    const totalValeur = b.vendu.valeur + b.cours.valeur + b.stock.valeur;
    const parAgent = {};
    const add = (rows, k) => rows.forEach((m) => {
      const id = m.agent_id ?? "—";
      parAgent[id] ??= { vendu: 0, cours: 0, stock: 0 };
      parAgent[id][k] += Number(m.commission_ttc) || 0;
    });
    add(vendus, "vendu"); add(cours, "cours"); add(stock, "stock");
    return { b, total, totalValeur, parAgent };
  }, [mandats, period]);

  if (!ok || !data) return null;
  const { b, total, totalValeur, parAgent } = data;
  const pct = (v) => (total ? Math.round((v / total) * 100) : 0);

  const Carte = ({ titre, sous, couleur, x }) => (
    <div className="glass-kpi items-start text-left">
      <div className="text-xs glass-muted flex items-center gap-1.5"><i className="inline-block w-2.5 h-2.5 rounded-full" style={{ background: couleur }} />{titre}</div>
      <div className="text-xl font-semibold text-slate-800">{formatEuro(x.commission)}</div>
      <div className="text-xs glass-muted mt-1">{x.n} véhicule{x.n > 1 ? "s" : ""} · {formatEuro(x.valeur)} de ventes</div>
      <div className="text-xs glass-muted">{sous}</div>
    </div>
  );

  return (
    <div className="glass-card p-4 space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="font-semibold text-lg text-slate-800">Entrées d'argent potentielles</h2>
          <p className="text-sm glass-muted">Commissions : vendu sur la période, en cours de vente et stock à vendre.</p>
        </div>
        <div className="text-right">
          <div className="text-2xl font-semibold text-slate-800">{formatEuro(total)}</div>
          <div className="text-xs glass-muted">sur {formatEuro(totalValeur)} de véhicules</div>
        </div>
      </div>

      <div className="flex h-3 rounded-full overflow-hidden bg-slate-200/60">
        <div style={{ width: `${pct(b.vendu.commission)}%`, background: "#51b749" }} title="Vendu" />
        <div style={{ width: `${pct(b.cours.commission)}%`, background: "#fbd75b" }} title="En cours" />
        <div style={{ width: `${pct(b.stock.commission)}%`, background: "#5484ed" }} title="À vendre" />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <Carte titre="Vendu sur la période" sous="Vendu et livré, commission acquise" couleur="#51b749" x={b.vendu} />
        <Carte titre="En cours de vente" sous="Sous offre ou paiement en séquestre" couleur="#fbd75b" x={b.cours} />
        <Carte titre="À vendre" sous="Publié ou mandat signé, si tout se vend" couleur="#5484ed" x={b.stock} />
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-xs glass-muted text-left">
            <tr><th className="py-1 pr-3 font-medium">Commercial</th><th className="py-1 pr-3 font-medium text-right">Vendu</th><th className="py-1 pr-3 font-medium text-right">En cours</th><th className="py-1 pr-3 font-medium text-right">À vendre</th><th className="py-1 font-medium text-right">Total</th></tr>
          </thead>
          <tbody>
            {Object.entries(parAgent).sort((x, y) => (y[1].vendu + y[1].cours + y[1].stock) - (x[1].vendu + x[1].cours + x[1].stock)).map(([id, v]) => (
              <tr key={id} className="border-t border-white/30">
                <td className="py-1.5 pr-3 text-slate-800">{agents[id] ?? "Sans commercial"}</td>
                <td className="py-1.5 pr-3 text-right">{formatEuro(v.vendu)}</td>
                <td className="py-1.5 pr-3 text-right">{formatEuro(v.cours)}</td>
                <td className="py-1.5 pr-3 text-right">{formatEuro(v.stock)}</td>
                <td className="py-1.5 text-right font-medium">{formatEuro(v.vendu + v.cours + v.stock)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
