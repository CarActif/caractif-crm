import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/supabaseClient";
import { useCurrentAgent } from "@/context/CurrentAgentContext";
import { RESULTATS_APPEL, enregistrerAppel, creerRdv } from "@/lib/prospection";
import {
  PRIORITES, ACTIONS, fetchPriorites, lancerClassement, genererBrouillon, changerStatutResultat, cloreResultatsContact,
} from "@/lib/assistants";

function demain10h() {
  const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(10, 0, 0, 0);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function Brouillon({ titre, texte, onRegenerer, occupe }) {
  const [copie, setCopie] = useState(false);
  const copier = async () => {
    try { await navigator.clipboard.writeText(texte); setCopie(true); setTimeout(() => setCopie(false), 1500); } catch { /* ignore */ }
  };
  return (
    <div className="w-full rounded-xl bg-white/70 p-3 text-sm space-y-2">
      <div className="flex items-center justify-between gap-2">
        <strong className="text-slate-800">{titre}</strong>
        <span className="flex gap-3">
          <button type="button" className="text-blue-600 hover:underline" onClick={copier}>{copie ? "Copié ✔" : "Copier"}</button>
          <button type="button" className="text-blue-600 hover:underline disabled:opacity-50" disabled={occupe} onClick={onRegenerer}>Régénérer</button>
        </span>
      </div>
      <p className="whitespace-pre-wrap text-slate-700">{texte}</p>
      <p className="text-xs glass-muted">Proposition à relire : rien n'est envoyé automatiquement.</p>
    </div>
  );
}

/** Onglet « Priorités du jour » : propositions de l'assistant Relances, à valider par le commercial. */
export default function PrioritesDuJour({ onChange }) {
  const { agent, isGerant, isChef } = useCurrentAgent();
  const [rows, setRows] = useState([]);
  const [agents, setAgents] = useState([]);
  const [vue, setVue] = useState("moi"); // chef : "moi" | "equipe"
  const [filtreAgent, setFiltreAgent] = useState("");
  const [loading, setLoading] = useState(true);
  const [calcul, setCalcul] = useState(false);
  const [msg, setMsg] = useState(null);
  const [occupe, setOccupe] = useState({}); // id+type -> true
  const [rappel, setRappel] = useState({});
  const [lienAgenda, setLienAgenda] = useState(null);

  const load = useCallback(async () => {
    try { setRows(await fetchPriorites()); } catch (e) { setMsg("Chargement impossible : " + e.message); }
    setLoading(false);
  }, []);
  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!isChef && !isGerant) return;
    supabase.from("agents").select("id, prenom, nom").eq("actif", true).order("prenom").then(({ data }) => setAgents(data ?? []));
  }, [isChef, isGerant]);

  const noms = useMemo(() => Object.fromEntries(agents.map((a) => [a.id, `${a.prenom} ${a.nom ?? ""}`.trim()])), [agents]);

  const visibles = useMemo(() => rows.filter((r) => {
    const a = r.contact.agent_id;
    if (isChef && vue === "moi" && a !== agent?.id) return false;
    if ((isChef && vue === "equipe" || isGerant) && filtreAgent && a !== filtreAgent) return false;
    return true;
  }), [rows, isChef, isGerant, vue, filtreAgent, agent?.id]);

  const actualiser = async () => {
    setCalcul(true); setMsg("Analyse en cours, cela peut prendre une minute…");
    try {
      const r = await lancerClassement();
      setMsg(`${r.classes} contact(s) analysés.`);
      await load(); onChange?.();
    } catch (e) { setMsg("Échec : " + e.message); }
    setCalcul(false);
  };

  const brouillon = async (r, type) => {
    const cle = r.id + type;
    setOccupe((o) => ({ ...o, [cle]: true }));
    try {
      const texte = await genererBrouillon(r.id, type);
      setRows((rs) => rs.map((x) => (x.id === r.id ? { ...x, [type === "sms" ? "brouillon_sms" : "brouillon_trame"]: texte } : x)));
    } catch (e) { setMsg("Échec : " + e.message); }
    setOccupe((o) => ({ ...o, [cle]: false }));
  };

  const appel = async (r, res, avecRappel) => {
    const c = r.contact;
    try {
      const date = rappel[r.id] || demain10h();
      await enregistrerAppel(c.id, res, { dateRappel: avecRappel ? date : null });
      if (res === "rdv_pris") setLienAgenda(await creerRdv(c, date));
      await cloreResultatsContact(c.id);
      setMsg(`${c.nom_complet} : appel enregistré.`);
      await load(); onChange?.();
    } catch (e) { setMsg("Échec : " + e.message); }
  };

  const ignorer = async (r) => {
    try { await changerStatutResultat(r.id, "ignore"); setRows((rs) => rs.filter((x) => x.id !== r.id)); onChange?.(); }
    catch (e) { setMsg("Échec : " + e.message); }
  };

  const derniere = rows[0]?.created_at;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={actualiser} disabled={calcul} className="px-3 py-1.5 rounded-xl bg-blue-600 text-white text-sm hover:bg-blue-700 disabled:opacity-60">
          {calcul ? "Analyse…" : "Actualiser mes priorités"}
        </button>
        {derniere && <span className="text-xs glass-muted">Dernière analyse : {new Date(derniere).toLocaleString("fr-FR")}</span>}
        {isChef && (
          <span className="flex gap-1">
            {[["moi", "Mes contacts"], ["equipe", "Mon équipe"]].map(([v, l]) => (
              <button key={v} type="button" onClick={() => setVue(v)} className={`px-3 py-1 rounded-full text-sm ${vue === v ? "bg-blue-600 text-white" : "bg-white/60 text-slate-700"}`}>{l}</button>
            ))}
          </span>
        )}
        {((isChef && vue === "equipe") || isGerant) && (
          <select className="glass-input py-1 text-sm w-auto" value={filtreAgent} onChange={(e) => setFiltreAgent(e.target.value)}>
            <option value="">Tous les commerciaux</option>
            {agents.map((a) => <option key={a.id} value={a.id}>{noms[a.id]}</option>)}
          </select>
        )}
      </div>
      {msg && <p className="text-sm text-blue-700">{msg}</p>}
      {lienAgenda && <a href={lienAgenda} target="_blank" rel="noreferrer" className="text-sm text-blue-600 underline">+ Ajouter ce RDV à Google Agenda</a>}
      <p className="text-xs glass-muted">L'assistant propose, vous décidez : aucun message n'est envoyé et rien n'est modifié sans votre action.</p>

      <div className="glass-card p-4 space-y-3 max-h-[70vh] overflow-y-auto">
        {visibles.map((r) => {
          const c = r.contact;
          const p = PRIORITES[r.priorite];
          return (
            <div key={r.id} className="flex flex-wrap items-start gap-3 border-b border-white/40 pb-3 last:border-0">
              <div className="min-w-[12rem] flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${p?.classe ?? "bg-slate-100"}`}>{r.priorite}. {p?.label}</span>
                  <p className="font-medium text-slate-800">{c.nom_complet}</p>
                </div>
                {c.telephone && <a href={`tel:${c.telephone}`} className="text-sm text-blue-600">{c.telephone}</a>}
                {(isGerant || (isChef && vue === "equipe")) && noms[c.agent_id] && <p className="text-xs glass-muted">Commercial : {noms[c.agent_id]}</p>}
                <p className="text-sm text-slate-700">{r.raison}</p>
                <p className="text-sm text-slate-800"><strong>Action conseillée :</strong> {ACTIONS[r.action] ?? r.action}</p>
                {r.doute && <p className="text-sm rounded-lg bg-amber-50 text-amber-800 px-2 py-1">⚠ {r.doute}</p>}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input type="datetime-local" className="glass-input py-1 text-sm w-auto" value={rappel[r.id] ?? demain10h()} onChange={(e) => setRappel((x) => ({ ...x, [r.id]: e.target.value }))} />
                {RESULTATS_APPEL.map((x) => (
                  <button key={x.value} className="px-2 py-1 rounded bg-white/70 hover:bg-white text-sm" onClick={() => appel(r, x.value, x.rappel)}>{x.label}</button>
                ))}
              </div>
              <div className="w-full flex flex-wrap gap-2">
                <button type="button" disabled={occupe[r.id + "sms"]} className="px-2 py-1 rounded bg-emerald-50 text-emerald-800 text-sm hover:bg-emerald-100 disabled:opacity-60" onClick={() => brouillon(r, "sms")}>
                  {occupe[r.id + "sms"] ? "Rédaction…" : r.brouillon_sms ? "Revoir le SMS" : "Écrire un SMS"}
                </button>
                <button type="button" disabled={occupe[r.id + "trame"]} className="px-2 py-1 rounded bg-emerald-50 text-emerald-800 text-sm hover:bg-emerald-100 disabled:opacity-60" onClick={() => brouillon(r, "trame")}>
                  {occupe[r.id + "trame"] ? "Rédaction…" : r.brouillon_trame ? "Revoir la trame d'appel" : "Trame d'appel"}
                </button>
                <button type="button" className="px-2 py-1 rounded text-sm text-slate-500 hover:text-slate-800" onClick={() => ignorer(r)}>Ignorer</button>
              </div>
              {r.brouillon_sms && <Brouillon titre="SMS proposé" texte={r.brouillon_sms} occupe={occupe[r.id + "sms"]} onRegenerer={() => brouillon(r, "sms")} />}
              {r.brouillon_trame && <Brouillon titre="Trame d'appel" texte={r.brouillon_trame} occupe={occupe[r.id + "trame"]} onRegenerer={() => brouillon(r, "trame")} />}
            </div>
          );
        })}
        {!loading && visibles.length === 0 && (
          <p className="text-sm glass-muted">Aucune priorité pour le moment. Cliquez sur « Actualiser mes priorités » pour lancer l'analyse.</p>
        )}
      </div>
    </div>
  );
}
