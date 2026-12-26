import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/supabaseClient";
import { etatFiche, synthese } from "@/lib/conformite";
import { formatDateFr } from "@/lib/mandatDates";

const LIBELLES = { conforme: "Conforme à 100 %", non_conforme: "Non conforme", en_cours: "En cours", a_faire: "À remplir" };
const TONS = { conforme: "conf-ok", non_conforme: "conf-non", en_cours: "conf-attente", a_faire: "conf-attente" };
const VENDUS = ["Vendu", "Livré / garantie activée"];

/** Suivi des fiches de conformité : combien de ventes sont conformes à 100 %, par commercial. */
export default function Conformite() {
  const [ventes, setVentes] = useState(null);
  const [agents, setAgents] = useState([]);
  const [err, setErr] = useState("");
  const [mois, setMois] = useState("");
  const [agent, setAgent] = useState("");
  const [etat, setEtat] = useState("");
  const [simu, setSimu] = useState(false);

  useEffect(() => {
    (async () => {
      const [a, m] = await Promise.all([
        supabase.from("agents").select("id, prenom, nom"),
        supabase.from("mandats").select("id, marque, modele, immatriculation, statut, agent_id, date_vente, simulation").in("statut", VENDUS).order("date_vente", { ascending: false, nullsFirst: false }),
      ]);
      const f = await supabase.from("conformite_fiches").select("mandat_id, statut, nb_oui, nb_non, nb_so, nb_points, reponse_le");
      if (a.error || m.error || f.error) { setErr("Le suivi n'a pas pu être chargé. Rechargez la page."); setVentes([]); return; }
      const parMandat = Object.fromEntries((f.data ?? []).map((x) => [x.mandat_id, x]));
      setAgents(a.data ?? []);
      setVentes((m.data ?? []).map((v) => ({ ...v, fiche: parMandat[v.id], etat: etatFiche(parMandat[v.id]) })));
    })();
  }, []);

  const noms = useMemo(() => Object.fromEntries(agents.map((a) => [a.id, `${a.prenom} ${a.nom}`])), [agents]);
  const base = useMemo(() => (ventes ?? []).filter((v) => (simu || !v.simulation) && (!mois || (v.date_vente ?? "").startsWith(mois))), [ventes, mois, simu]);
  const filtre = base.filter((v) => !agent || v.agent_id === agent);
  const s = synthese(filtre.map((v) => v.etat));
  const lignes = filtre.filter((v) => !etat || v.etat === etat);
  const parAgent = useMemo(() => {
    const g = {};
    base.forEach((v) => { (g[v.agent_id] ??= []).push(v.etat); });
    return Object.entries(g).map(([id, e]) => ({ id, ...synthese(e) })).sort((a, b) => b.total - a.total);
  }, [base]);

  if (!ventes) return <div className="glass-page glass-page-inner"><p className="glass-muted">Chargement…</p></div>;

  return (
    <div className="glass-page glass-page-inner space-y-4">
      <div>
        <h1 className="glass-heading">Conformité des ventes</h1>
        <p className="glass-muted text-sm">Une vente est conforme à 100 % quand sa fiche validée ne contient aucun « non ».</p>
      </div>
      {err && <p className="est-msg-err rounded-lg p-2 text-sm">{err}</p>}

      <div className="flex flex-wrap items-center gap-3">
        <input type="month" className="glass-input w-auto" value={mois} onChange={(e) => setMois(e.target.value)} aria-label="Mois de vente" />
        <select className="glass-input w-auto" value={agent} onChange={(e) => setAgent(e.target.value)} aria-label="Commercial">
          <option value="">Tous les commerciaux</option>
          {parAgent.map((a) => <option key={a.id} value={a.id}>{noms[a.id] ?? "Sans commercial"}</option>)}
        </select>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={simu} onChange={(e) => setSimu(e.target.checked)} /> Inclure les ventes de simulation</label>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {["conforme", "non_conforme", "en_cours", "a_faire"].map((k) => (
          <button key={k} type="button" aria-pressed={etat === k} onClick={() => setEtat(etat === k ? "" : k)} className={`glass-card p-4 text-left conf-carte ${etat === k ? "choisi" : ""}`}>
            <span className={`conf-etat ${TONS[k]}`}>{LIBELLES[k]}</span>
            <span className="block text-2xl font-bold mt-2">{s[k]}</span>
            <span className="text-sm glass-muted">{k === "conforme" ? (s.taux == null ? "Aucune fiche validée" : `${s.taux} % des ${s.validees} fiches validées`) : `sur ${s.total} ventes`}</span>
          </button>
        ))}
      </div>

      {parAgent.length > 0 && (
        <div className="glass-card p-4 overflow-x-auto">
          <h2 className="font-semibold mb-2">Par commercial</h2>
          <table className="glass-table w-full">
            <thead><tr><th>Commercial</th><th>Ventes</th><th>Conformes</th><th>Non conformes</th><th>À contrôler</th><th>Taux</th></tr></thead>
            <tbody>
              {parAgent.map((a) => (
                <tr key={a.id} className="glass-table-row"><td>{noms[a.id] ?? "Sans commercial"}</td><td>{a.total}</td><td>{a.conforme}</td><td>{a.non_conforme}</td><td>{a.en_cours + a.a_faire}</td><td>{a.taux == null ? "Aucune fiche" : `${a.taux} %`}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="glass-card p-4 overflow-x-auto">
        <h2 className="font-semibold mb-2">Ventes{etat ? ` : ${LIBELLES[etat].toLowerCase()}` : ""} ({lignes.length})</h2>
        {lignes.length === 0
          ? <p className="text-sm glass-muted">Aucune vente ici. Une vente apparaît dès que son mandat passe au statut « Vendu ».</p>
          : (
            <table className="glass-table w-full">
              <thead><tr><th>Vente</th><th>Véhicule</th><th>Commercial</th><th>Fiche</th><th>Oui / non</th><th></th></tr></thead>
              <tbody>
                {lignes.slice(0, 200).map((v) => (
                  <tr key={v.id} className="glass-table-row">
                    <td className="whitespace-nowrap">{v.date_vente ? formatDateFr(v.date_vente) : "Sans date"}</td>
                    <td>{v.marque} {v.modele} <span className="glass-muted whitespace-nowrap">{v.immatriculation}</span>{v.simulation && <span className="glass-muted"> (simulation)</span>}</td>
                    <td>{noms[v.agent_id] ?? "Sans commercial"}</td>
                    <td className="whitespace-nowrap"><span className={`conf-etat ${TONS[v.etat]}`}>{LIBELLES[v.etat]}</span></td>
                    <td className="whitespace-nowrap">{v.fiche ? `${v.fiche.nb_oui} / ${v.fiche.nb_non}` : ""}</td>
                    <td><Link to={`/detail/${v.id}#conformite`} className="conf-ouvrir">Ouvrir</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        {lignes.length > 200 && <p className="text-sm glass-muted mt-2">200 premières ventes affichées. Filtrez par mois ou par commercial pour voir les autres.</p>}
      </div>
    </div>
  );
}
