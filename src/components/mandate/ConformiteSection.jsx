import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FileText, Lock, Paperclip, ShieldCheck } from "lucide-react";
import { supabase } from "@/supabaseClient";
import { useCurrentAgent } from "@/context/CurrentAgentContext";
import { TYPES_DOCUMENTS, bilanFiche, parSection } from "@/lib/conformite";
import { ajouterDocuments, lienDocument, lienMandatSigne, listerDocuments, ouvrirDocument } from "@/lib/documentsMandat";

const dateFr = (d) => (d ? new Date(d).toLocaleDateString("fr-FR") : "");
const CHOIX = [["oui", "Oui"], ["non", "Non"], ["so", "Sans objet"]];

/** Fiche de conformité d'un mandat : points contrôlés, preuves, validation, réponse de l'agent. */
export default function ConformiteSection({ mandatId, agentId }) {
  const { agent, isGerant, isChef } = useCurrentAgent();
  const controle = isGerant || (isChef && agentId !== agent?.id);
  const [points, setPoints] = useState([]);
  const [fiche, setFiche] = useState(null);
  const [rep, setRep] = useState({});
  const [suite, setSuite] = useState({ a_corriger: "", echeance: "" });
  const [docs, setDocs] = useState([]);
  const [signe, setSigne] = useState(null);
  const [msg, setMsg] = useState(null);
  const [occupe, setOccupe] = useState(false);
  const [charge, setCharge] = useState(false);
  const [modifie, setModifie] = useState(false);
  const [texte, setTexte] = useState("");
  const fichier = useRef(null);
  const typeEnvoi = useRef("autre");

  const charger = useCallback(async () => {
    const [p, f, s] = await Promise.all([
      supabase.from("conformite_points").select("*").eq("actif", true).order("ordre"),
      supabase.from("conformite_fiches").select("*").eq("mandat_id", mandatId).maybeSingle(),
      supabase.from("mandat_signatures").select("id,pdf_signe_path,signe_le").eq("mandat_id", mandatId).order("signe_le", { ascending: false }),
    ]);
    if (p.error || f.error) setMsg({ ok: false, t: "La fiche n'a pas pu être chargée. Rechargez la page." });
    setPoints(p.data ?? []); setFiche(f.data ?? null);
    setRep(f.data?.reponses ?? {});
    setSuite({ a_corriger: f.data?.a_corriger ?? "", echeance: f.data?.echeance ?? "" });
    setSigne((s.data ?? []).find((x) => x.pdf_signe_path) ?? null);
    setDocs(await listerDocuments(mandatId).catch(() => []));
    setModifie(false);
    setCharge(!p.error && !f.error);
  }, [mandatId]);
  useEffect(() => { charger(); }, [charger]);
  useEffect(() => {
    if (charge && window.location.hash === "#conformite") document.getElementById("conformite")?.scrollIntoView();
  }, [charge]);

  const verrou = Boolean(fiche?.valide_le);
  const typesPresents = useMemo(() => [...docs.map((d) => d.type), ...(signe ? ["mandat"] : [])], [docs, signe]);
  const b = bilanFiche(points, rep, typesPresents);

  const changer = (code, patch) => { setRep((r) => ({ ...r, [code]: { ...r[code], ...patch } })); setModifie(true); };
  const faire = async (fn, ok) => {
    setOccupe(true); setMsg(null);
    try { await fn(); if (ok) setMsg({ ok: true, t: ok }); }
    catch (e) { setMsg({ ok: false, t: e.message ?? "Une erreur est survenue." }); }
    setOccupe(false);
  };

  const enregistrer = (valider) => faire(async () => {
    const corps = { mandat_id: mandatId, reponses: rep, a_corriger: suite.a_corriger.trim() || null, echeance: suite.echeance || null };
    const { error } = fiche
      ? await supabase.from("conformite_fiches").update(corps).eq("mandat_id", mandatId)
      : await supabase.from("conformite_fiches").insert(corps);
    if (error) throw error;
    if (valider) {
      const v = await supabase.from("conformite_fiches").update({ valide_le: new Date().toISOString() }).eq("mandat_id", mandatId);
      if (v.error) throw v.error;
    }
    await charger();
  }, valider ? "Fiche validée. Le commercial peut maintenant la lire et y répondre." : "Fiche enregistrée.");

  const demanderValidation = () => {
    const alerte = b.sansPreuve ? `${b.sansPreuve} point(s) « oui » n'ont aucun document. ` : "";
    if (window.confirm(`${alerte}Valider la fiche ? Elle sera verrouillée et visible par le commercial.`)) enregistrer(true);
  };
  const rouvrir = () => window.confirm("Rouvrir cette fiche ? L'ancienne version reste dans l'historique.") && faire(async () => {
    const { error } = await supabase.from("conformite_fiches").update({ valide_le: null }).eq("mandat_id", mandatId);
    if (error) throw error;
    await charger();
  }, "Fiche rouverte.");
  const repondre = () => faire(async () => {
    const { error } = await supabase.rpc("conformite_repondre", { p_mandat: mandatId, p_texte: texte });
    if (error) throw error;
    await charger();
  }, "Réponse envoyée.");

  const choisirFichier = (type) => { typeEnvoi.current = type; fichier.current?.click(); };
  const envoyer = (e) => {
    const fs = [...e.target.files]; e.target.value = "";
    if (fs.length) faire(async () => {
      await ajouterDocuments(mandatId, typeEnvoi.current, fs);
      setDocs(await listerDocuments(mandatId));
    }, "Document ajouté.");
  };
  const ouvrir = (fn) => ouvrirDocument(fn).catch((e) => setMsg({ ok: false, t: e.message }));

  if (!charge) return msg ? <section className="glass-card p-6 mb-6"><p className="est-msg-err rounded-lg p-2 text-sm">{msg.t}</p></section> : null;

  const etat = verrou ? (fiche.statut === "conforme" ? "Conforme à 100 %" : "Non conforme") : fiche ? "En cours" : controle ? "À remplir" : "Pas encore validée";
  const ton = verrou ? (fiche.statut === "conforme" ? "conf-ok" : "conf-non") : "conf-attente";

  return (
    <section id="conformite" className="glass-card p-4 sm:p-6 mb-6 conf">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
        <h3 className="text-lg font-semibold flex items-center gap-2"><ShieldCheck size={18} aria-hidden="true" /> Fiche de conformité</h3>
        <span className={`conf-etat ${ton}`}>{etat}</span>
      </div>
      <p className="text-sm glass-muted mb-3">
        {controle || verrou
          ? `${b.oui} oui, ${b.non} non, ${b.so} sans objet, ${b.reste} sans réponse${b.sansPreuve && controle ? `. ${b.sansPreuve} « oui » sans document` : ""}.`
          : "Ajoutez ici les documents demandés. Le résultat du contrôle s'affichera après validation par votre responsable."}
        {verrou && ` Validée le ${dateFr(fiche.valide_le)}.`}
      </p>
      {msg && <p role="status" className={`${msg.ok ? "est-msg-ok" : "est-msg-err"} rounded-lg p-2 text-sm mb-3`}>{msg.t}</p>}
      <input ref={fichier} type="file" multiple accept="image/*,application/pdf" className="hidden" onChange={envoyer} aria-label="Choisir un document" />

      {parSection(points).map((s) => (
        <div key={s.titre} className="mb-4">
          <h4 className="conf-section">{s.titre}</h4>
          {s.points.map((p) => {
            const r = rep[p.code] ?? {};
            const preuves = docs.filter((d) => p.types.includes(d.type));
            const pdf = signe && p.types.includes("mandat");
            return (
              <div key={p.code} className="conf-ligne">
                <div className="min-w-0">
                  <p className="text-sm font-medium">{p.ordre}. {p.libelle} {p.article && <span className="glass-muted font-normal">(art. {p.article})</span>}</p>
                  <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                    {pdf && <button type="button" className="conf-doc" onClick={() => ouvrir(() => lienMandatSigne(signe.id))}><FileText size={13} aria-hidden="true" /><span>Mandat signé</span></button>}
                    {preuves.map((d) => <button type="button" key={d.id} title={d.nom} className="conf-doc" onClick={() => ouvrir(() => lienDocument(d.path))}><FileText size={13} aria-hidden="true" /><span>{TYPES_DOCUMENTS[d.type] ?? d.type} : {d.nom}</span></button>)}
                    {!verrou && p.types.length > 0 && <button type="button" disabled={occupe} className="conf-ajout" onClick={() => choisirFichier(p.types[0])} aria-label={`Ajouter : ${TYPES_DOCUMENTS[p.types[0]]}`}><Paperclip size={13} aria-hidden="true" />{preuves.length || pdf ? "Ajouter" : TYPES_DOCUMENTS[p.types[0]]}</button>}
                  </div>
                  {controle && !verrou && (r.r === "non" || r.note) && (
                    <input className="glass-input mt-2 text-sm" value={r.note ?? ""} placeholder="Faits constatés, date" aria-label={`Faits constatés, point ${p.ordre}`} onChange={(e) => changer(p.code, { note: e.target.value })} />
                  )}
                  {verrou && r.note && <p className="text-sm mt-1.5">Faits : {r.note}</p>}
                </div>
                {controle && !verrou && (
                  <div className="conf-choix" role="group" aria-label={`Réponse, point ${p.ordre}`}>
                    {CHOIX.filter(([k]) => k !== "so" || p.so_possible).map(([k, l]) => (
                      <button type="button" key={k} aria-pressed={r.r === k} className={r.r === k ? `actif-${k}` : ""} onClick={() => changer(p.code, { r: r.r === k ? undefined : k })}>{l}</button>
                    ))}
                  </div>
                )}
                {verrou && <span className={`conf-etat ${r.r === "oui" ? "conf-ok" : r.r === "non" ? "conf-non" : "conf-attente"}`}>{CHOIX.find(([k]) => k === r.r)?.[1] ?? "Sans réponse"}</span>}
              </div>
            );
          })}
        </div>
      ))}

      {controle && !verrou && (
        <div className="space-y-3">
          <label className="block text-sm">À corriger
            <textarea rows={2} className="glass-input mt-1" value={suite.a_corriger} onChange={(e) => { setSuite({ ...suite, a_corriger: e.target.value }); setModifie(true); }} />
          </label>
          <label className="block text-sm max-w-[220px]">À corriger avant le
            <input type="date" className="glass-input mt-1" value={suite.echeance} onChange={(e) => { setSuite({ ...suite, echeance: e.target.value }); setModifie(true); }} />
          </label>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={occupe || !modifie} className="glass-btn-secondary" onClick={() => enregistrer(false)}>{occupe ? "Enregistrement…" : "Enregistrer"}</button>
            <button type="button" disabled={occupe || !b.complet} className="glass-btn-primary" onClick={demanderValidation}>Valider la fiche</button>
          </div>
          {!b.complet && <p className="text-sm glass-muted">Répondez aux {b.reste} points restants pour pouvoir valider.</p>}
        </div>
      )}

      {verrou && (
        <div className="space-y-3 text-sm">
          {fiche.a_corriger && <p><strong>À corriger{fiche.echeance ? ` avant le ${dateFr(fiche.echeance)}` : ""} :</strong> {fiche.a_corriger}</p>}
          {fiche.reponse_le && <p><strong>Réponse du commercial, le {dateFr(fiche.reponse_le)} :</strong> {fiche.reponse_agent}</p>}
          {!fiche.reponse_le && agentId === agent?.id && (
            <div className="space-y-2">
              <label className="block">Votre réponse (une seule fois, sous 8 jours)
                <textarea rows={3} className="glass-input mt-1" value={texte} onChange={(e) => setTexte(e.target.value)} />
              </label>
              <button type="button" disabled={occupe || !texte.trim()} className="glass-btn-primary" onClick={repondre}>Envoyer ma réponse</button>
            </div>
          )}
          <p className="glass-muted flex items-center gap-1.5"><Lock size={14} aria-hidden="true" /> Fiche verrouillée, historique conservé.</p>
          {isGerant && <button type="button" disabled={occupe} className="glass-btn-secondary" onClick={rouvrir}>Rouvrir la fiche</button>}
        </div>
      )}
    </section>
  );
}
