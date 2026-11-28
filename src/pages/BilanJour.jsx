import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/supabaseClient";
import { useCurrentAgent } from "@/context/CurrentAgentContext";
import { toLocalISODate } from "@/lib/gerant/dateIso";

const JOURS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];
const RESSENTI = ["Mauvaise", "Moyenne", "Correcte", "Bonne", "Excellente"];
const CHARGE = ["Très légère", "Légère", "Normale", "Chargée", "Très chargée"];
const DIFFICULTES = [
  ["telephone", "Téléphone"], ["premier_rdv", "1er rendez-vous"], ["acheteurs", "Acheteurs"],
  ["negociation", "Négociation"], ["organisation", "Organisation"], ["motivation", "Motivation"],
];
const VIDE = {
  travaille: true,
  appels_emis: 0, appels_joints: 0, rdv_estimation_pris: 0, appels_a_rappeler: 0, appels_refus: 0,
  contacts_recus: 0, infos_seules: 0, visites_demandees: 0,
  estimations_realisees: 0, mandats_signes: 0, photos_realisees: 0, rdv_annules: 0,
  visites_realisees: 0, acheteurs_filtres: 0, offres_recues: 0, ventes_conclues: 0,
  stops: 0, ressenti: null, charge: null, difficultes: [], commentaire: "",
};
const CHAMPS = Object.keys(VIDE);

const parseIso = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
const lundiDe = (iso) => { const d = parseIso(iso); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d; };
const ajoute = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const libelle = (iso) => parseIso(iso).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
const taux = (a, b) => (b > 0 ? `${Math.round((a / b) * 100)} %` : "—");

function Compteur({ label, aide, value, onChange, max }) {
  const set = (v) => onChange(Math.max(0, Math.min(max ?? 9999, Number.isFinite(v) ? v : 0)));
  return (
    <div className="flex items-center justify-between gap-3 py-1.5">
      <div className="min-w-0">
        <div className="text-sm font-medium text-slate-800">{label}</div>
        {aide && <div className="text-xs text-slate-500">{aide}</div>}
      </div>
      <div className="flex items-center gap-1 shrink-0">
        <button type="button" aria-label={`Moins ${label}`} className="h-9 w-9 rounded-lg bg-slate-100 text-lg leading-none" onClick={() => set(value - 1)}>−</button>
        <input aria-label={label} inputMode="numeric" className="glass-input w-16 text-center py-1.5" value={value} onChange={(e) => set(parseInt(e.target.value || "0", 10))} />
        <button type="button" aria-label={`Plus ${label}`} className="h-9 w-9 rounded-lg bg-slate-100 text-lg leading-none" onClick={() => set(value + 1)}>+</button>
      </div>
    </div>
  );
}

/** Section repliable : le résumé reste visible quand elle est fermée. */
function Section({ titre, resume, ouvert, onToggle, children }) {
  return (
    <section className="glass-card overflow-hidden">
      <button type="button" aria-expanded={ouvert} onClick={onToggle} className="w-full flex items-center gap-3 p-4 text-left">
        <span className={`text-slate-500 transition-transform ${ouvert ? "rotate-90" : ""}`} aria-hidden="true">▸</span>
        <span className="font-semibold text-slate-800">{titre}</span>
        <span className="ml-auto text-xs text-slate-500 text-right">{resume}</span>
      </button>
      {ouvert && <div className="px-5 pb-4 space-y-1 border-t border-slate-100">{children}</div>}
    </section>
  );
}

const Sous = ({ children }) => <h3 className="pt-3 pb-1 text-xs font-semibold uppercase tracking-wide text-blue-700">{children}</h3>;

function Choix({ options, value, onChange, nom }) {
  return (
    <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={nom}>
      {options.map((l, i) => (
        <button key={l} type="button" role="radio" aria-checked={value === i + 1}
          className={`px-3 py-2 rounded-xl border text-sm ${value === i + 1 ? "bg-blue-600 text-white border-blue-600" : "bg-white text-slate-700 border-slate-300"}`}
          onClick={() => onChange(value === i + 1 ? null : i + 1)}>{l}</button>
      ))}
    </div>
  );
}

/** Bilan de fin de journée, saisi par le commercial. */
export default function BilanJour() {
  const { agent } = useCurrentAgent();
  const aujourdhui = toLocalISODate(new Date());
  const [jour, setJour] = useState(aujourdhui);
  const [f, setF] = useState(VIDE);
  const [semaine, setSemaine] = useState([]);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [ouvert, setOuvert] = useState({ tel: true });

  const lundi = useMemo(() => lundiDe(jour), [jour]);
  const dimanche = useMemo(() => ajoute(lundi, 6), [lundi]);
  const basc = (k) => () => setOuvert((o) => ({ ...o, [k]: !o[k] }));

  const charger = useCallback(async () => {
    if (!agent?.id) return;
    const { data } = await supabase.from("bilans_journaliers").select("*").eq("agent_id", agent.id)
      .gte("jour", toLocalISODate(lundi)).lte("jour", toLocalISODate(dimanche));
    setSemaine(data ?? []);
    const ce = (data ?? []).find((r) => r.jour === jour);
    setF(ce ? Object.fromEntries(CHAMPS.map((k) => [k, ce[k] ?? VIDE[k]])) : VIDE);
    setMsg("");
  }, [agent?.id, jour, lundi, dimanche]);
  useEffect(() => { charger(); }, [charger]);

  const maj = (k) => (v) => setF((p) => {
    const n = { ...p, [k]: v };
    n.appels_joints = Math.min(n.appels_joints, n.appels_emis);
    n.rdv_estimation_pris = Math.min(n.rdv_estimation_pris, n.appels_joints);
    n.appels_a_rappeler = Math.min(n.appels_a_rappeler, n.appels_joints);
    n.appels_refus = Math.min(n.appels_refus, n.appels_joints);
    n.contacts_recus = Math.max(n.contacts_recus, n.infos_seules + n.visites_demandees);
    n.visites_realisees = Math.min(n.visites_realisees, n.visites_demandees);
    n.acheteurs_filtres = Math.min(n.acheteurs_filtres, Math.max(n.visites_demandees - n.visites_realisees, 0));
    n.offres_recues = Math.min(n.offres_recues, n.visites_realisees);
    n.ventes_conclues = Math.min(n.ventes_conclues, n.offres_recues);
    n.mandats_signes = Math.min(n.mandats_signes, n.estimations_realisees);
    return n;
  });
  const basculeDiff = (k) => setF((p) => ({ ...p, difficultes: p.difficultes.includes(k) ? p.difficultes.filter((x) => x !== k) : [...p.difficultes, k] }));

  const enregistrer = async () => {
    setBusy(true); setMsg("");
    const base = f.travaille ? f : { ...VIDE, travaille: false, commentaire: f.commentaire };
    const { error } = await supabase.from("bilans_journaliers").upsert(
      { agent_id: agent.id, jour, ...base, commentaire: base.commentaire?.trim() || null },
      { onConflict: "agent_id,jour" },
    );
    setBusy(false);
    if (error) return setMsg(`Erreur : ${error.message}`);
    setMsg("Bilan enregistré. Ton chef de secteur le voit.");
    charger();
  };

  const lignes = Array.from({ length: 7 }, (_, i) => {
    const iso = toLocalISODate(ajoute(lundi, i));
    return { iso, label: JOURS[i], row: semaine.find((r) => r.jour === iso), passe: iso <= aujourdhui };
  });
  const toutOuvrir = (v) => setOuvert(v ? { tel: 1, est: 1, ach: 1, stop: 1, jour: 1, com: 1 } : {});

  return (
    <div className="space-y-4 max-w-3xl">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold text-slate-800">Bilan du jour</h1>
        <p className="text-sm text-slate-600 capitalize">{libelle(jour)}</p>
      </header>

      <div className="glass-card p-4 flex flex-wrap items-center gap-3">
        <label htmlFor="jour-bilan" className="text-sm text-slate-600">Jour</label>
        <input id="jour-bilan" type="date" max={aujourdhui} className="glass-input py-1.5" value={jour} onChange={(e) => e.target.value && setJour(e.target.value)} />
        <button type="button" className="text-sm text-blue-600 hover:underline" onClick={() => setJour(aujourdhui)}>Aujourd’hui</button>
        <label className="ml-auto flex items-center gap-2 text-sm font-medium text-slate-700">
          <input type="checkbox" checked={f.travaille} onChange={(e) => setF((p) => ({ ...p, travaille: e.target.checked }))} className="h-5 w-5" />
          J’ai travaillé ce jour-là
        </label>
      </div>

      {!f.travaille ? (
        <p className="glass-card p-5 text-sm text-slate-600">Jour de repos : rien à saisir. Enregistre pour que ton chef de secteur le sache.</p>
      ) : (
        <>
          <div className="flex justify-end gap-3 text-xs">
            <button type="button" className="text-blue-600 hover:underline" onClick={() => toutOuvrir(true)}>Tout ouvrir</button>
            <button type="button" className="text-blue-600 hover:underline" onClick={() => toutOuvrir(false)}>Tout fermer</button>
          </div>

          <Section titre="Téléphone" ouvert={!!ouvert.tel} onToggle={basc("tel")}
            resume={`${f.appels_emis} émis · ${f.appels_joints} jointes · ${f.contacts_recus} reçus`}>
            <Sous>Appels émis (prospection)</Sous>
            <Compteur label="Appels émis" value={f.appels_emis} onChange={maj("appels_emis")} />
            <Compteur label="Personnes jointes" aide={`Joignabilité : ${taux(f.appels_joints, f.appels_emis)}`} value={f.appels_joints} onChange={maj("appels_joints")} max={f.appels_emis} />
            <Compteur label="RDV d’estimation obtenus" aide={`Appel → RDV : ${taux(f.rdv_estimation_pris, f.appels_joints)}`} value={f.rdv_estimation_pris} onChange={maj("rdv_estimation_pris")} max={f.appels_joints} />
            <Compteur label="À rappeler" aide="Jointes, intéressées plus tard" value={f.appels_a_rappeler} onChange={maj("appels_a_rappeler")} max={f.appels_joints} />
            <Compteur label="Refus" aide="Jointes, pas intéressées" value={f.appels_refus} onChange={maj("appels_refus")} max={f.appels_joints} />
            <Sous>Appels et messages reçus (acheteurs)</Sous>
            <Compteur label="Appels / messages reçus" aide="Tous les contacts entrants, quel que soit le motif" value={f.contacts_recus} onChange={maj("contacts_recus")} />
            <Compteur label="dont infos seulement" aide="Renseignements sur le véhicule ou la société, sans visite" value={f.infos_seules} onChange={maj("infos_seules")} max={Math.max(f.contacts_recus - f.visites_demandees, 0)} />
            <Compteur label="dont demandes de visite" value={f.visites_demandees} onChange={maj("visites_demandees")} max={Math.max(f.contacts_recus - f.infos_seules, 0)} />
          </Section>

          <Section titre="Estimations (1ers rendez-vous)" ouvert={!!ouvert.est} onToggle={basc("est")}
            resume={`${f.estimations_realisees} faites · ${f.mandats_signes} mandats`}>
            <Compteur label="Estimations réalisées" value={f.estimations_realisees} onChange={maj("estimations_realisees")} />
            <Compteur label="Mandats signés" aide={`Closing : ${taux(f.mandats_signes, f.estimations_realisees)}`} value={f.mandats_signes} onChange={maj("mandats_signes")} max={f.estimations_realisees} />
            <Compteur label="Séances photos réalisées" value={f.photos_realisees} onChange={maj("photos_realisees")} />
            <Compteur label="RDV annulés ou non honorés" value={f.rdv_annules} onChange={maj("rdv_annules")} />
          </Section>

          <Section titre="Acheteurs et visites" ouvert={!!ouvert.ach} onToggle={basc("ach")}
            resume={`${f.visites_realisees} visites · ${f.offres_recues} offres · ${f.ventes_conclues} ventes`}>
            <Compteur label="Visites réalisées" aide={`Sur ${f.visites_demandees} demande${f.visites_demandees > 1 ? "s" : ""} de visite : ${taux(f.visites_realisees, f.visites_demandees)}`} value={f.visites_realisees} onChange={maj("visites_realisees")} max={f.visites_demandees} />
            <Compteur label="Acheteurs écartés avant visite" aide="Non qualifiés, pas sérieux, hors budget" value={f.acheteurs_filtres} onChange={maj("acheteurs_filtres")} max={Math.max(f.visites_demandees - f.visites_realisees, 0)} />
            <Compteur label="Offres reçues" aide={`Visite → offre : ${taux(f.offres_recues, f.visites_realisees)}`} value={f.offres_recues} onChange={maj("offres_recues")} max={f.visites_realisees} />
            <Compteur label="Ventes conclues" aide={`Offre → vente : ${taux(f.ventes_conclues, f.offres_recues)}`} value={f.ventes_conclues} onChange={maj("ventes_conclues")} max={f.offres_recues} />
          </Section>

          <Section titre="Stops" ouvert={!!ouvert.stop} onToggle={basc("stop")} resume={`${f.stops} stop${f.stops > 1 ? "s" : ""}`}>
            <Compteur label="Stops du jour" aide="Mandat arrêté, vendeur qui retire son véhicule, vente tombée à l’eau" value={f.stops} onChange={maj("stops")} />
          </Section>

          <Section titre="Ma journée" ouvert={!!ouvert.jour} onToggle={basc("jour")}
            resume={[f.ressenti && `Journée ${RESSENTI[f.ressenti - 1].toLowerCase()}`, f.charge && `charge ${CHARGE[f.charge - 1].toLowerCase()}`].filter(Boolean).join(" · ") || "Non renseigné"}>
            <Sous>Comment s’est passée ta journée ?</Sous>
            <Choix nom="Ressenti" options={RESSENTI} value={f.ressenti} onChange={(v) => setF((p) => ({ ...p, ressenti: v }))} />
            <Sous>Charge de travail ressentie</Sous>
            <Choix nom="Charge" options={CHARGE} value={f.charge} onChange={(v) => setF((p) => ({ ...p, charge: v }))} />
            <Sous>Où as-tu eu des difficultés ?</Sous>
            <div className="flex flex-wrap gap-2">
              {DIFFICULTES.map(([k, l]) => (
                <button key={k} type="button" aria-pressed={f.difficultes.includes(k)} onClick={() => basculeDiff(k)}
                  className={`px-3 py-2 rounded-xl border text-sm ${f.difficultes.includes(k) ? "bg-amber-500 text-white border-amber-500" : "bg-white text-slate-700 border-slate-300"}`}>{l}</button>
              ))}
            </div>
            <p className="text-xs text-slate-500 pt-1">Une journée peut être excellente et très chargée : les deux réponses sont indépendantes.</p>
          </Section>
        </>
      )}

      <Section titre="Commentaire (facultatif)" ouvert={!!ouvert.com} onToggle={basc("com")} resume={f.commentaire ? "Renseigné" : "—"}>
        <p className="text-xs text-slate-500 pt-2">Ce qui s’est bien passé, ce qui bloque, besoin d’aide.</p>
        <textarea className="glass-input w-full min-h-[90px]" aria-label="Commentaire" value={f.commentaire ?? ""} onChange={(e) => setF((p) => ({ ...p, commentaire: e.target.value }))} />
      </Section>

      <div className="flex items-center gap-3">
        <button type="button" disabled={busy || !agent?.id} onClick={enregistrer} className="glass-btn-primary px-6 py-3 disabled:opacity-60">{busy ? "…" : "Enregistrer mon bilan"}</button>
        {msg && <span role="status" className={`text-sm ${msg.startsWith("Erreur") ? "text-red-700" : "text-emerald-700"}`}>{msg}</span>}
      </div>

      <section className="glass-card p-5 space-y-3">
        <h2 className="font-semibold text-slate-800">Ma semaine</h2>
        <div className="grid grid-cols-7 gap-2 text-center">
          {lignes.map((l) => {
            const r = l.row;
            const etat = r ? (r.travaille ? "ok" : "repos") : l.passe ? "manque" : "futur";
            const style = { ok: "bg-emerald-50 border-emerald-300", repos: "bg-slate-100 border-slate-200", manque: "bg-amber-50 border-amber-400", futur: "bg-white border-slate-200 opacity-60" }[etat];
            return (
              <button key={l.iso} type="button" onClick={() => l.iso <= aujourdhui && setJour(l.iso)} className={`rounded-xl border p-2 text-xs ${style} ${l.iso === jour ? "ring-2 ring-blue-500" : ""}`}>
                <div className="font-semibold text-slate-700">{l.label}</div>
                <div className="text-slate-600">{etat === "ok" ? `${r.ventes_conclues} vente${r.ventes_conclues > 1 ? "s" : ""}` : etat === "repos" ? "Repos" : etat === "manque" ? "À saisir" : "—"}</div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
