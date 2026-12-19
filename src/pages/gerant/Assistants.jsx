import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/supabaseClient";
import { useCurrentAgent } from "@/context/CurrentAgentContext";
import { lancerClassement } from "@/lib/assistants";

const MODELES = ["claude-haiku-5-5", "claude-sonnet-5-5"];

/** Réglage de l'assistant Relances (gérant uniquement) : consignes, modèle, lancement, journal. */
export default function Assistants() {
  const { agent } = useCurrentAgent();
  const [a, setA] = useState(null);
  const [journal, setJournal] = useState([]);
  const [msg, setMsg] = useState(null);
  const [calcul, setCalcul] = useState(false);

  const load = useCallback(async () => {
    const [x, j] = await Promise.all([
      supabase.from("assistants").select("*").eq("slug", "relances").maybeSingle(),
      supabase.from("assistant_journal").select("id, action, debut, nb_contacts, tokens_entree, tokens_sortie, succes, message").eq("assistant_slug", "relances").order("debut", { ascending: false }).limit(20),
    ]);
    if (x.error) setMsg("Erreur : " + x.error.message);
    setA(x.data); setJournal(j.data ?? []);
  }, []);
  useEffect(() => { load(); }, [load]);

  const maj = (k, v) => setA((s) => ({ ...s, [k]: v }));

  const enregistrer = async () => {
    const { error } = await supabase.from("assistants").update({
      modele: a.modele, consigne: a.consigne, consigne_sms: a.consigne_sms, consigne_trame: a.consigne_trame, actif: a.actif, modifie_par: agent?.id ?? null,
    }).eq("slug", "relances");
    setMsg(error ? "Erreur : " + error.message : "Enregistré. S'applique au prochain lancement.");
  };

  const lancer = async () => {
    setCalcul(true); setMsg("Analyse en cours, cela peut prendre une minute…");
    try {
      const r = await lancerClassement();
      setMsg(`Terminé : ${r.classes} contact(s) classés (${r.tokens_entree} jetons envoyés, ${r.tokens_sortie} reçus).`);
      load();
    } catch (e) { setMsg("Échec : " + e.message); }
    setCalcul(false);
  };

  if (!a) return <div className="glass-page glass-page-inner">{msg ?? "Chargement…"}</div>;

  const zone = (k, titre, aide, rows) => (
    <div className="glass-card p-4 space-y-2">
      <h2 className="font-semibold text-slate-800">{titre}</h2>
      <p className="text-xs glass-muted">{aide}</p>
      <textarea className="glass-input w-full text-sm font-mono" rows={rows} value={a[k] ?? ""} onChange={(e) => maj(k, e.target.value)} />
    </div>
  );

  return (
    <div className="glass-page glass-page-inner space-y-4 max-w-4xl">
      <h1 className="glass-heading">Assistants</h1>
      <p className="text-sm glass-muted">Assistant « Relances » : classe les contacts à rappeler, rédige un SMS ou une trame d'appel à la demande. Il propose seulement, il n'envoie rien.</p>

      <div className="glass-card p-4 flex flex-wrap items-center gap-4">
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!a.actif} onChange={(e) => maj("actif", e.target.checked)} /> Actif</label>
        <label className="flex items-center gap-2 text-sm">Modèle
          <select className="glass-input py-1 w-auto" value={a.modele} onChange={(e) => maj("modele", e.target.value)}>
            {[...new Set([a.modele, ...MODELES])].map((m) => <option key={m}>{m}</option>)}
          </select>
        </label>
        <button type="button" onClick={lancer} disabled={calcul} className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-sm hover:bg-emerald-700 disabled:opacity-60">
          {calcul ? "Analyse…" : "Lancer maintenant (tous les contacts)"}
        </button>
      </div>

      {zone("consigne", "Consigne du classement", "Les règles de priorité. Le format de réponse est imposé par le code et ne se modifie pas ici.", 16)}
      {zone("consigne_sms", "Consigne des SMS", "Ton, longueur, signature.", 6)}
      {zone("consigne_trame", "Consigne des trames d'appel", "Structure de la trame proposée au commercial.", 5)}

      <div className="flex items-center gap-3">
        <button type="button" onClick={enregistrer} className="px-4 py-2 rounded-xl bg-blue-600 text-white hover:bg-blue-700">Enregistrer</button>
        {msg && <span className="text-sm text-blue-700">{msg}</span>}
      </div>

      <div className="glass-card p-4 space-y-2">
        <h2 className="font-semibold text-slate-800">Dernières exécutions</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="text-left text-slate-500"><th className="py-1 pr-3">Date</th><th className="pr-3">Action</th><th className="pr-3">Contacts</th><th className="pr-3">Jetons (entrée / sortie)</th><th>Résultat</th></tr></thead>
            <tbody>
              {journal.map((j) => (
                <tr key={j.id} className="border-t border-white/40 align-top">
                  <td className="py-1 pr-3 whitespace-nowrap">{new Date(j.debut).toLocaleString("fr-FR")}</td>
                  <td className="pr-3">{j.action}</td>
                  <td className="pr-3">{j.nb_contacts ?? "—"}</td>
                  <td className="pr-3">{j.tokens_entree ?? 0} / {j.tokens_sortie ?? 0}</td>
                  <td className={j.succes ? "text-emerald-700" : "text-rose-700"}>{j.succes ? "OK" : "Échec"}{j.message ? ` · ${j.message}` : ""}</td>
                </tr>
              ))}
              {journal.length === 0 && <tr><td colSpan={5} className="py-2 glass-muted">Aucune exécution pour l'instant.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
