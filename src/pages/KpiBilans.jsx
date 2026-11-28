import { useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { supabase } from "@/supabaseClient";
import { toLocalISODate } from "@/lib/gerant/dateIso";

const JOURS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];
const RESSENTI = ["Mauvaise", "Moyenne", "Correcte", "Bonne", "Excellente"];
const CHARGE = ["Très légère", "Légère", "Normale", "Chargée", "Très chargée"];
const DIFF = { telephone: "Téléphone", premier_rdv: "1er rendez-vous", acheteurs: "Acheteurs", negociation: "Négociation", organisation: "Organisation", motivation: "Motivation" };
const SOMMES = ["appels_emis", "appels_joints", "rdv_estimation_pris", "appels_a_rappeler", "appels_refus", "contacts_recus", "infos_seules", "visites_demandees", "estimations_realisees", "mandats_signes", "photos_realisees", "rdv_annules", "visites_realisees", "acheteurs_filtres", "offres_recues", "ventes_conclues", "stops"];

const parseIso = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
const ajoute = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const lundiDe = (d) => ajoute(d, -((d.getDay() + 6) % 7));
const iso = (d) => toLocalISODate(d);

/** Étapes de l'entonnoir. `min` = volume minimum pour juger un taux. */
const ETAPES = [
  { k: "joignabilite", l: "Joignabilité", n: "appels_joints", d: "appels_emis", min: 30, conseil: "Téléphone : créneaux d’appel, qualité des fichiers" },
  { k: "appel_rdv", l: "Appel → RDV", n: "rdv_estimation_pris", d: "appels_joints", min: 15, conseil: "Téléphone : accroche et prise de rendez-vous" },
  { k: "closing", l: "Closing mandat", n: "mandats_signes", d: "estimations_realisees", min: 6, conseil: "1er rendez-vous : argumentaire et closing" },
  { k: "tri", l: "Tri des acheteurs", n: "visites_realisees", d: "visites_demandees", min: 8, conseil: "Acheteurs : filtre avant de faire visiter" },
  { k: "visite_offre", l: "Visite → offre", n: "offres_recues", d: "visites_realisees", min: 8, conseil: "Visites : conduite de la visite et qualification" },
  { k: "mandat_vente", l: "Mandat → vente", n: "ventes_conclues", d: "mandats_signes", min: 6, conseil: "Qualité des mandats : prix réaliste, véhicule vendable" },
  { k: "offre_vente", l: "Offre → vente", n: "ventes_conclues", d: "offres_recues", min: 4, conseil: "Négociation : conclusion des ventes" },
];
const pct = (n, d) => (d > 0 ? n / d : null);
const fmt = (v) => (v == null ? "—" : `${Math.round(v * 100)} %`);

function agreger(rows) {
  const t = Object.fromEntries(SOMMES.map((k) => [k, 0]));
  let jours = 0, ress = 0, nRess = 0, ch = 0, nCh = 0;
  const diff = {};
  rows.forEach((r) => {
    if (!r.travaille) return;
    jours += 1;
    SOMMES.forEach((k) => { t[k] += Number(r[k]) || 0; });
    if (r.ressenti) { ress += r.ressenti; nRess += 1; }
    if (r.charge) { ch += r.charge; nCh += 1; }
    (r.difficultes ?? []).forEach((d) => { diff[d] = (diff[d] || 0) + 1; });
  });
  t.jours = jours; t.ressenti = nRess ? ress / nRess : null; t.charge = nCh ? ch / nCh : null; t.diff = diff;
  return t;
}
const taux = (t, e) => pct(t[e.n], t[e.d]);
const verifVolume = (t, e) => t[e.d] >= e.min;

function ton(v, moy) {
  if (v == null || !moy) return "bg-slate-100 text-slate-600";
  if (v >= moy * 1.1) return "bg-emerald-100 text-emerald-800";
  if (v <= moy * 0.8) return "bg-red-100 text-red-800";
  return "bg-slate-100 text-slate-800";
}

function Delta({ v, prev }) {
  if (v == null || prev == null) return <span className="text-xs text-slate-400">vs période préc. —</span>;
  const d = Math.round((v - prev) * 100);
  const c = d >= 2 ? "text-emerald-700" : d <= -2 ? "text-red-700" : "text-slate-500";
  return <span className={`text-xs ${c}`}>{d > 0 ? "▲" : d < 0 ? "▼" : "■"} {d > 0 ? "+" : ""}{d} pts vs période préc.</span>;
}

/** Ligne repliable dans une carte. */
function Cat({ titre, resume, children, ouvert, onToggle }) {
  return (
    <div className="border-t border-slate-100">
      <button type="button" aria-expanded={ouvert} onClick={onToggle} className="w-full flex items-center gap-2 py-2 text-left text-sm">
        <span className={`text-slate-400 transition-transform ${ouvert ? "rotate-90" : ""}`} aria-hidden="true">▸</span>
        <span className="font-medium text-slate-800">{titre}</span>
        <span className="ml-auto text-xs text-slate-500">{resume}</span>
      </button>
      {ouvert && <div className="pb-2 pl-5 grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-1 text-sm">{children}</div>}
    </div>
  );
}
const Ligne = ({ l, v }) => <div className="flex justify-between gap-2"><span className="text-slate-600">{l}</span><span className="font-semibold text-slate-800">{v}</span></div>;

function Entonnoir({ t }) {
  const lignes = [
    ["Appels émis", t.appels_emis], ["Personnes jointes", t.appels_joints], ["RDV d’estimation obtenus", t.rdv_estimation_pris],
    ["Estimations réalisées", t.estimations_realisees], ["Mandats signés", t.mandats_signes],
    ["Appels et messages reçus", t.contacts_recus], ["Demandes de visite", t.visites_demandees], ["Visites réalisées", t.visites_realisees], ["Offres reçues", t.offres_recues], ["Ventes conclues", t.ventes_conclues],
  ];
  const max = Math.max(1, ...lignes.map((l) => l[1]));
  return (
    <div className="space-y-1.5">
      {lignes.map(([l, v]) => (
        <div key={l} className="flex items-center gap-3 text-sm">
          <div className="w-48 shrink-0 text-slate-700">{l}</div>
          <div className="flex-1 bg-slate-100 rounded h-4"><div className="bg-blue-500 h-4 rounded" style={{ width: `${(v / max) * 100}%` }} /></div>
          <div className="w-12 text-right font-semibold text-slate-800">{v}</div>
        </div>
      ))}
    </div>
  );
}

/** Bilans quotidiens : synthèse en haut, une carte par commercial, détail à la demande. Périmètre appliqué par la base (RLS). */
export default function KpiBilans() {
  const { pathname } = useLocation();
  const base = pathname.startsWith("/gerant") ? "/gerant/equipe" : "/equipe";
  const [mode, setMode] = useState("semaine");
  const [vue, setVue] = useState("cartes");
  const [ref, setRef] = useState(() => new Date());
  const [agents, setAgents] = useState([]);
  const [rows, setRows] = useState([]);
  const [prevRows, setPrevRows] = useState([]);
  const [chargement, setChargement] = useState(true);
  const [carte, setCarte] = useState(null);
  const [cats, setCats] = useState({});

  const { debut, fin, pDebut, pFin } = useMemo(() => {
    let d, f;
    if (mode === "semaine") { d = lundiDe(ref); f = ajoute(d, 6); } else { d = new Date(ref.getFullYear(), ref.getMonth(), 1); f = new Date(ref.getFullYear(), ref.getMonth() + 1, 0); }
    const pf = ajoute(d, -1);
    const pd = mode === "semaine" ? ajoute(d, -7) : new Date(d.getFullYear(), d.getMonth() - 1, 1);
    return { debut: d, fin: f, pDebut: pd, pFin: pf };
  }, [mode, ref]);

  useEffect(() => {
    let vivant = true;
    (async () => {
      setChargement(true);
      const [a, b] = await Promise.all([
        supabase.from("agents").select("id,prenom,nom,role,actif").eq("role", "commercial").eq("actif", true).order("prenom"),
        supabase.from("bilans_journaliers").select("*").gte("jour", iso(pDebut)).lte("jour", iso(fin)),
      ]);
      if (!vivant) return;
      const tous = b.data ?? [];
      setAgents(a.data ?? []);
      setRows(tous.filter((r) => r.jour >= iso(debut)));
      setPrevRows(tous.filter((r) => r.jour <= iso(pFin)));
      setChargement(false);
    })();
    return () => { vivant = false; };
  }, [debut, fin, pDebut, pFin]);

  const parAgent = useMemo(() => agents.map((a) => {
    const r = rows.filter((x) => x.agent_id === a.id);
    return { a, r, t: agreger(r) };
  }), [agents, rows]);
  const equipe = useMemo(() => agreger(rows), [rows]);
  const prev = useMemo(() => agreger(prevRows), [prevRows]);
  const moy = Object.fromEntries(ETAPES.map((e) => [e.k, taux(equipe, e)]));

  const diagnostic = (t) => {
    let pire = null;
    ETAPES.forEach((e) => {
      if (!verifVolume(t, e) || !moy[e.k]) return;
      const ecart = taux(t, e) / moy[e.k];
      if (ecart <= 0.8 && (!pire || ecart < pire.ecart)) pire = { ecart, e };
    });
    return pire?.e.conseil ?? null;
  };

  const decaler = (s) => setRef((r) => (mode === "semaine" ? ajoute(r, 7 * s) : new Date(r.getFullYear(), r.getMonth() + s, 1)));
  const titre = mode === "semaine"
    ? `Semaine du ${debut.toLocaleDateString("fr-FR", { day: "numeric", month: "long" })} au ${fin.toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}`
    : debut.toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
  const nbJours = Math.round((fin - debut) / 86400000) + 1;
  const jours = Array.from({ length: nbJours }, (_, i) => iso(ajoute(debut, i)));
  const aujourdhui = iso(new Date());
  const manquantsDe = (r) => jours.filter((j) => j <= aujourdhui && !r.some((x) => x.jour === j)).length;
  const manquants = parAgent.reduce((s, { r }) => s + manquantsDe(r), 0);
  const basc = (id, k) => setCats((c) => ({ ...c, [`${id}-${k}`]: !c[`${id}-${k}`] }));
  const moralTxt = (t) => [t.ressenti && `Journées ${RESSENTI[Math.round(t.ressenti) - 1].toLowerCase()}s`, t.charge && `charge ${CHARGE[Math.round(t.charge) - 1].toLowerCase()}`].filter(Boolean).join(" · ") || "—";

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold text-slate-800 mr-auto">Bilans et KPI de l’équipe</h1>
        <div className="flex rounded-lg overflow-hidden border border-slate-300" role="group" aria-label="Période">
          {["semaine", "mois"].map((m) => (
            <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)} className={`px-4 py-1.5 text-sm capitalize ${mode === m ? "bg-blue-600 text-white" : "bg-white text-slate-700"}`}>{m}</button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <button type="button" aria-label="Période précédente" className="h-9 w-9 rounded-lg bg-slate-100" onClick={() => decaler(-1)}>‹</button>
          <span className="text-sm font-medium text-slate-700 capitalize min-w-[14rem] text-center">{titre}</span>
          <button type="button" aria-label="Période suivante" className="h-9 w-9 rounded-lg bg-slate-100" onClick={() => decaler(1)}>›</button>
        </div>
      </header>

      {chargement && <p className="text-sm text-slate-500">Chargement…</p>}

      {/* Synthèse */}
      <section className="space-y-3" aria-label="Synthèse de l’équipe">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="glass-card p-4"><div className="text-xs text-slate-500">Ventes conclues</div><div className="text-3xl font-bold text-slate-800">{equipe.ventes_conclues}</div><div className="text-xs text-slate-400">période préc. : {prev.ventes_conclues}</div></div>
          <div className="glass-card p-4"><div className="text-xs text-slate-500">Mandats signés</div><div className="text-3xl font-bold text-slate-800">{equipe.mandats_signes}</div><div className="text-xs text-slate-400">période préc. : {prev.mandats_signes}</div></div>
          <div className="glass-card p-4"><div className="text-xs text-slate-500">Moral de l’équipe</div><div className="text-base font-semibold text-slate-800 pt-1">{moralTxt(equipe)}</div><div className="text-xs text-slate-400">{equipe.jours} jours travaillés</div></div>
          <div className="glass-card p-4"><div className="text-xs text-slate-500">Stops</div><div className="text-3xl font-bold text-slate-800">{equipe.stops}</div><div className="text-xs text-slate-400">période préc. : {prev.stops}</div></div>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          {ETAPES.map((e) => (
            <div key={e.k} className="glass-card p-3">
              <div className="text-xs text-slate-500">{e.l}</div>
              <div className="text-2xl font-bold text-slate-800">{fmt(taux(equipe, e))}</div>
              <Delta v={taux(equipe, e)} prev={taux(prev, e)} />
            </div>
          ))}
        </div>
      </section>

      <div className="flex items-center gap-3">
        <div className="flex rounded-lg overflow-hidden border border-slate-300" role="group" aria-label="Affichage">
          {[["cartes", "Cartes"], ["comparatif", "Comparatif"]].map(([k, l]) => (
            <button key={k} type="button" aria-pressed={vue === k} onClick={() => setVue(k)} className={`px-4 py-1.5 text-sm ${vue === k ? "bg-blue-600 text-white" : "bg-white text-slate-700"}`}>{l}</button>
          ))}
        </div>
        {manquants > 0 && <span className="text-xs rounded-full bg-amber-100 text-amber-800 px-2.5 py-0.5">{manquants} bilan{manquants > 1 ? "s" : ""} non saisi{manquants > 1 ? "s" : ""}</span>}
      </div>

      {vue === "cartes" ? (
        <div className="grid gap-4 md:grid-cols-2">
          {parAgent.map(({ a, r, t }) => {
            const ouvert = carte === a.id;
            const conseil = diagnostic(t);
            const pastilles = [ETAPES[1], ETAPES[2], ETAPES[3]];
            const commentaires = r.filter((x) => x.commentaire && x.commentaire !== "SIMULATION");
            const diffTop = Object.entries(t.diff).sort((x, y) => y[1] - x[1]).slice(0, 3);
            return (
              <article key={a.id} className={`glass-card ${ouvert ? "md:col-span-2" : ""}`}>
                <button type="button" aria-expanded={ouvert} onClick={() => setCarte(ouvert ? null : a.id)} className="w-full text-left p-4 space-y-3">
                  <div className="flex items-center gap-3">
                    <span className={`text-slate-400 transition-transform ${ouvert ? "rotate-90" : ""}`} aria-hidden="true">▸</span>
                    <h2 className="font-semibold text-slate-800 text-lg">{a.prenom} {a.nom}</h2>
                    <span className="ml-auto text-right"><span className="text-2xl font-bold text-slate-800">{t.ventes_conclues}</span> <span className="text-xs text-slate-500">vente{t.ventes_conclues > 1 ? "s" : ""} · {t.mandats_signes} mandat{t.mandats_signes > 1 ? "s" : ""}</span></span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1" aria-label="Jours travaillés">
                    {jours.map((j) => {
                      const x = r.find((y) => y.jour === j);
                      const c = !x ? (j <= aujourdhui ? "bg-amber-300" : "bg-slate-100") : !x.travaille ? "bg-slate-300" : x.ventes_conclues > 0 ? "bg-emerald-500" : "bg-blue-400";
                      return <span key={j} title={`${parseIso(j).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })} : ${!x ? "bilan non saisi" : !x.travaille ? "repos" : `${x.ventes_conclues} vente(s)`}`} className={`h-3.5 w-3.5 rounded-sm ${c}`} />;
                    })}
                    <span className="ml-2 text-xs text-slate-500">{t.jours} jour{t.jours > 1 ? "s" : ""} travaillé{t.jours > 1 ? "s" : ""}</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {pastilles.map((e) => (
                      <span key={e.k} className={`text-xs rounded-full px-2.5 py-1 ${verifVolume(t, e) ? ton(taux(t, e), moy[e.k]) : "bg-slate-100 text-slate-500"}`}>{e.l} : <b>{fmt(taux(t, e))}</b></span>
                    ))}
                  </div>
                  <p className="text-xs text-slate-600">{conseil ? <>À travailler : <b>{conseil}</b></> : t.jours ? "Aucun point faible repéré." : "Pas encore de bilan sur la période."}</p>
                </button>

                {ouvert && (
                  <div className="px-4 pb-4 space-y-1">
                    <Cat titre="Téléphone" ouvert={!!cats[`${a.id}-tel`]} onToggle={() => basc(a.id, "tel")}
                      resume={`${t.appels_emis} émis · ${t.appels_joints} jointes · ${t.contacts_recus} reçus`}>
                      <Ligne l="Appels émis" v={t.appels_emis} /><Ligne l="Personnes jointes" v={`${t.appels_joints} (${fmt(taux(t, ETAPES[0]))})`} /><Ligne l="RDV obtenus" v={`${t.rdv_estimation_pris} (${fmt(taux(t, ETAPES[1]))})`} />
                      <Ligne l="À rappeler" v={t.appels_a_rappeler} /><Ligne l="Refus" v={t.appels_refus} /><Ligne l="Appels par jour" v={t.jours ? Math.round(t.appels_emis / t.jours) : "—"} />
                      <Ligne l="Appels / messages reçus" v={t.contacts_recus} /><Ligne l="dont infos seulement" v={t.infos_seules} /><Ligne l="dont demandes de visite" v={t.visites_demandees} />
                    </Cat>
                    <Cat titre="Estimations" ouvert={!!cats[`${a.id}-est`]} onToggle={() => basc(a.id, "est")}
                      resume={`${t.estimations_realisees} faites · closing ${fmt(taux(t, ETAPES[2]))}`}>
                      <Ligne l="Estimations réalisées" v={t.estimations_realisees} /><Ligne l="Mandats signés" v={t.mandats_signes} /><Ligne l="Séances photos" v={t.photos_realisees} /><Ligne l="RDV annulés / non honorés" v={t.rdv_annules} />
                    </Cat>
                    <Cat titre="Acheteurs et visites" ouvert={!!cats[`${a.id}-ach`]} onToggle={() => basc(a.id, "ach")}
                      resume={`${t.visites_realisees} visites · ${t.offres_recues} offres`}>
                      <Ligne l="Demandes de visite" v={t.visites_demandees} /><Ligne l="Visites réalisées" v={`${t.visites_realisees} (${fmt(taux(t, ETAPES[3]))})`} /><Ligne l="Écartés avant visite" v={t.acheteurs_filtres} />
                      <Ligne l="Offres reçues" v={`${t.offres_recues} (${fmt(taux(t, ETAPES[4]))})`} /><Ligne l="Ventes conclues" v={`${t.ventes_conclues} (${fmt(taux(t, ETAPES[5]))})`} />
                    </Cat>
                    <Cat titre="Stops" ouvert={!!cats[`${a.id}-stop`]} onToggle={() => basc(a.id, "stop")} resume={`${t.stops}`}>
                      <Ligne l="Stops sur la période" v={t.stops} />
                    </Cat>
                    <Cat titre="Ressenti et difficultés" ouvert={!!cats[`${a.id}-moral`]} onToggle={() => basc(a.id, "moral")} resume={moralTxt(t)}>
                      <Ligne l="Journées" v={t.ressenti ? `${RESSENTI[Math.round(t.ressenti) - 1]} (${t.ressenti.toFixed(1)}/5)` : "—"} />
                      <Ligne l="Charge ressentie" v={t.charge ? `${CHARGE[Math.round(t.charge) - 1]} (${t.charge.toFixed(1)}/5)` : "—"} />
                      <Ligne l="Difficultés citées" v={diffTop.length ? diffTop.map(([k, n]) => `${DIFF[k] ?? k} ×${n}`).join(", ") : "—"} />
                    </Cat>
                    {commentaires.length > 0 && (
                      <Cat titre="Commentaires" ouvert={!!cats[`${a.id}-com`]} onToggle={() => basc(a.id, "com")} resume={`${commentaires.length}`}>
                        <div className="col-span-full space-y-1">{commentaires.map((x) => <p key={x.id} className="text-sm text-slate-700"><b>{parseIso(x.jour).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })}</b> : {x.commentaire}</p>)}</div>
                      </Cat>
                    )}
                    <div className="pt-2 text-right"><Link className="text-sm text-blue-700 hover:underline" to={`${base}/${a.id}`}>Ouvrir la fiche complète →</Link></div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      ) : (
        <section className="glass-card p-5 space-y-3 overflow-x-auto">
          <h2 className="font-semibold text-slate-800">Comparatif des taux</h2>
          <table className="w-full text-sm min-w-[52rem]">
            <thead>
              <tr className="text-left text-slate-500">
                <th className="py-1 pr-3 font-medium">Commercial</th><th className="px-2 font-medium text-center">Jours</th><th className="px-2 font-medium text-center">Appels / jour</th>
                {ETAPES.map((e) => <th key={e.k} className="px-2 font-medium text-center">{e.l}</th>)}
              </tr>
            </thead>
            <tbody>
              {parAgent.map(({ a, t }) => (
                <tr key={a.id} className="border-t border-slate-100">
                  <td className="py-1.5 pr-3 font-medium">{a.prenom} {a.nom}</td>
                  <td className="px-2 text-center">{t.jours}</td>
                  <td className="px-2 text-center">{t.jours ? Math.round(t.appels_emis / t.jours) : "—"}</td>
                  {ETAPES.map((e) => <td key={e.k} className={`px-2 text-center rounded ${verifVolume(t, e) ? ton(taux(t, e), moy[e.k]) : "text-slate-400"}`} title={`${t[e.n]} / ${t[e.d]}`}>{fmt(taux(t, e))}</td>)}
                </tr>
              ))}
              <tr className="border-t-2 border-slate-300 font-semibold">
                <td className="py-1.5 pr-3">Moyenne équipe</td><td className="px-2 text-center">{equipe.jours}</td><td className="px-2 text-center">{equipe.jours ? Math.round(equipe.appels_emis / equipe.jours) : "—"}</td>
                {ETAPES.map((e) => <td key={e.k} className="px-2 text-center">{fmt(moy[e.k])}</td>)}
              </tr>
            </tbody>
          </table>
          <p className="text-xs text-slate-500">Vert : au moins 10 % au-dessus de la moyenne de l’équipe. Rouge : au moins 20 % en dessous. Un taux n’est colorié que s’il repose sur assez de volume.</p>
        </section>
      )}

      <details className="glass-card p-5">
        <summary className="cursor-pointer font-semibold text-slate-800">Entonnoir de l’équipe</summary>
        <div className="pt-3"><Entonnoir t={equipe} /></div>
      </details>

      <p className="text-xs text-slate-500">Petits carrés : vert = jour avec vente, bleu = jour travaillé sans vente, gris = repos, jaune = bilan non saisi. Chaque commercial choisit ses jours de travail : un repos n’est pas une absence.</p>
    </div>
  );
}
