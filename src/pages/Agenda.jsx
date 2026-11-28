import { useEffect, useState, useCallback, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { supabase } from "@/supabaseClient";
import { useCurrentAgent } from "@/context/CurrentAgentContext";
import { lienGoogleAgenda } from "@/lib/prospection";
import { statutLiaison, lienConnexion, deconnecter, synchroniserRdv, evenementsGoogle, agendaGoogleAgent, changerStatutRdv, enregistrerRetour } from "@/lib/googleCalendar";

const H0 = 7, H1 = 21, PX = 52;
const heures = Array.from({ length: H1 - H0 }, (_, i) => H0 + i);

// Palette = les 11 couleurs d'événement de Google Agenda (mêmes teintes dans le CRM et dans Google)
const G = {
  "1": { bg: "#a4bdfc", fg: "#1f2937" }, "2": { bg: "#7ae7bf", fg: "#1f2937" }, "3": { bg: "#dbadff", fg: "#1f2937" },
  "4": { bg: "#ff887c", fg: "#1f2937" }, "5": { bg: "#fbd75b", fg: "#1f2937" }, "6": { bg: "#ffb878", fg: "#1f2937" },
  "7": { bg: "#46d6db", fg: "#1f2937" }, "8": { bg: "#e1e1e1", fg: "#4b5563" }, "9": { bg: "#5484ed", fg: "#ffffff" },
  "10": { bg: "#51b749", fg: "#ffffff" }, "11": { bg: "#dc2127", fg: "#ffffff" },
};
const TYPES = {
  estimation: { label: "Estimation", color: "9", resultats: { signe: "Mandat signé", non_signe: "Pas de signature", realise: "Réalisé, à relancer" } },
  photos: { label: "Photos", color: "7", resultats: { realise: "Photos faites", non_signe: "Impossible / reporté" } },
  visite: { label: "Visite", color: "6", resultats: { signe: "Offre déposée", non_signe: "Sans suite", realise: "Visite faite, à relancer" } },
  vente: { label: "Vente", color: "3", resultats: { signe: "Vente conclue", non_signe: "Vente échouée", realise: "Réalisé" } },
  interne: { label: "Interne", color: "1", resultats: { realise: "Fait" } },
};
const RESULTATS = { realise: "2", signe: "10", non_signe: "11", annule: "8" };
const LIBELLE_RESULTAT = { realise: "Réalisé", signe: "Gagné", non_signe: "Sans suite", annule: "Annulé" };

const aTraiter = (r) => r.statut === "prevu" && new Date(r.fin) < new Date();
const couleurId = (r) => RESULTATS[r.statut] ?? (aTraiter(r) ? "5" : TYPES[r.type]?.color ?? "9");
const libelleStatut = (r) => {
  if (r.statut === "prevu") return aTraiter(r) ? "À traiter : compte rendu manquant" : "À venir";
  return TYPES[r.type]?.resultats?.[r.statut] ?? LIBELLE_RESULTAT[r.statut];
};

function lundi(d) { const x = new Date(d); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); x.setHours(0, 0, 0, 0); return x; }
const memeJour = (a, b) => new Date(a).toDateString() === new Date(b).toDateString();
const hm = (d) => new Date(d).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
function position(debut, fin) {
  const d = new Date(debut), f = new Date(fin);
  const top = Math.max(0, (d.getHours() + d.getMinutes() / 60 - H0) * PX);
  const bas = Math.min((H1 - H0) * PX, (f.getHours() + f.getMinutes() / 60 - H0) * PX);
  return { top, height: Math.max(22, bas - top) };
}
const Pastille = ({ id }) => <i className="inline-block w-3 h-3 rounded-full shrink-0" style={{ background: G[id].bg }} />;

export default function Agenda() {
  const { isGerant, isChef, agent: viewer } = useCurrentAgent();
  const [sp, setSp] = useSearchParams();
  const filtreBrut = sp.get("agent") || "";
  const [debut, setDebut] = useState(lundi(new Date()));
  const [rdvsTous, setRdvs] = useState([]);
  const [agentsVisibles, setAgentsVisibles] = useState([]);
  const peutChoisir = isGerant || isChef;
  // Par défaut chacun arrive sur SON agenda ; « tous » = vue d'ensemble (équipe pour le chef, tout le monde pour le gérant).
  const demande = filtreBrut === "tous" ? "" : filtreBrut || (peutChoisir ? viewer?.id ?? "" : "");
  const filtre = demande && (isGerant || agentsVisibles.length === 0 || agentsVisibles.includes(demande)) ? demande : "";
  const rdvs = useMemo(() => (filtre ? rdvsTous.filter((r) => r.agent_id === filtre) : rdvsTous), [rdvsTous, filtre]);
  const [agents, setAgents] = useState({});
  const [contacts, setContacts] = useState([]);
  const [liaison, setLiaison] = useState(undefined);
  const [gEventsTous, setGEvents] = useState([]);
  // Quand on regarde l'agenda d'un autre agent, les événements viennent de SON compte Google (le serveur vérifie les droits).
  const gEvents = gEventsTous;
  const autreId = filtre && filtre !== viewer?.id ? filtre : null;
  const [autre, setAutre] = useState(null);
  const [choix, setChoix] = useState(null);
  const [retour, setRetour] = useState("");
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState({ contact_id: "", date: "", lieu: "", type: "estimation" });
  const [msg, setMsg] = useState(null);

  useEffect(() => { statutLiaison().then(setLiaison).catch(() => setLiaison(null)); }, []);

  const load = useCallback(async () => {
    const fin = new Date(debut); fin.setDate(fin.getDate() + 7);
    const [r, a, c] = await Promise.all([
      supabase.from("rdv").select("id, debut, fin, lieu, statut, type, compte_rendu, agent_id, google_event_id, contacts:contact_id (nom_complet, telephone)")
        .gte("debut", debut.toISOString()).lt("debut", fin.toISOString()).order("debut"),
      supabase.from("agents").select("id, prenom, nom, superviseur_id"),
      supabase.from("contacts").select("id, nom_complet").order("nom_complet"),
    ]);
    setRdvs(r.data ?? []);
    setAgents(Object.fromEntries((a.data ?? []).map((x) => [x.id, `${x.prenom} ${x.nom}`])));
    // Menu des agendas consultables : le gérant voit tout le monde, le chef seulement lui-même et son équipe.
    setAgentsVisibles((a.data ?? []).filter((x) => isGerant || x.id === viewer?.id || (isChef && x.superviseur_id === viewer?.id)).map((x) => x.id));
    setContacts(c.data ?? []);
  }, [debut]);
  useEffect(() => { load(); }, [load]);

  const chargerGoogle = useCallback(() => {
    const fin = new Date(debut); fin.setDate(fin.getDate() + 7);
    if (autreId) {
      setAutre(null);
      agendaGoogleAgent(debut, fin, autreId)
        .then((r) => { setGEvents(r.events); setAutre({ connecte: r.connecte, email: r.google_email }); })
        .catch((e) => { setGEvents([]); setAutre({ connecte: false, erreur: e.message }); });
      return;
    }
    setAutre(null);
    if (!liaison) { setGEvents([]); return; }
    evenementsGoogle(debut, fin).then(setGEvents).catch(() => setGEvents([]));
  }, [liaison, debut, autreId]);
  useEffect(() => { chargerGoogle(); }, [chargerGoogle]);

  // Un compte rendu écrit directement dans la description Google remonte dans le CRM
  useEffect(() => {
    const parId = Object.fromEntries(gEvents.map((g) => [g.id, g]));
    const aMaj = rdvs.filter((r) => r.google_event_id && parId[r.google_event_id]?.retour && parId[r.google_event_id].retour !== r.compte_rendu);
    if (!aMaj.length) return;
    Promise.all(aMaj.map((r) => supabase.from("rdv").update({ compte_rendu: parId[r.google_event_id].retour }).eq("id", r.id))).then(load);
  }, [gEvents, rdvs, load]);

  const dejaSync = new Set(rdvs.map((r) => r.google_event_id).filter(Boolean));
  const jours = Array.from({ length: 7 }, (_, i) => { const d = new Date(debut); d.setDate(d.getDate() + i); return d; });
  const aujourdhui = new Date();
  const decaler = (n) => { const d = new Date(debut); d.setDate(d.getDate() + n * 7); setDebut(d); setChoix(null); };
  const fin6 = new Date(debut); fin6.setDate(fin6.getDate() + 6);
  const titre = `${debut.toLocaleDateString("fr-FR", { day: "numeric", month: "long" })} – ${fin6.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })}`;

  const ouvrir = (c) => { setChoix(c); setRetour(c.compte_rendu ?? ""); setMsg(null); };
  const connecter = async () => { try { window.location.href = await lienConnexion(); } catch (e) { setMsg(e.message); } };
  const retirer = async () => { await deconnecter(); setLiaison(null); };

  const appliquer = async (r, statut) => {
    if (statut !== "annule" && statut !== "prevu" && retour.trim().length < 5) { setMsg("Écris d'abord un petit compte rendu : ce qui s'est passé, la suite prévue."); return; }
    const cr = statut === "prevu" ? undefined : retour;
    try { await changerStatutRdv(r.id, statut, cr); }
    catch { await supabase.from("rdv").update({ statut, ...(cr !== undefined ? { compte_rendu: cr.trim() || null } : {}) }).eq("id", r.id); }
    setChoix(null); load(); chargerGoogle();
  };
  const sauverRetour = async (r) => {
    try { await enregistrerRetour(r.id, retour); }
    catch { await supabase.from("rdv").update({ compte_rendu: retour.trim() || null }).eq("id", r.id); }
    setMsg(null); setChoix(null); load(); chargerGoogle();
  };

  const ajouter = async (e) => {
    e.preventDefault();
    if (!form.contact_id || !form.date) return;
    const d = new Date(form.date);
    const { data: n, error } = await supabase.from("rdv").insert({
      contact_id: form.contact_id, type: form.type, debut: d.toISOString(), fin: new Date(d.getTime() + 3600000).toISOString(), lieu: form.lieu || null,
    }).select("id").single();
    if (error) { setMsg("Échec : " + error.message); return; }
    if (liaison) await synchroniserRdv(n.id);
    setForm({ contact_id: "", date: "", lieu: "", type: "estimation" }); setModal(false); setMsg(null); load(); chargerGoogle();
  };

  return (
    <div className="p-4 md:p-6 max-w-[1400px] mx-auto">
      <div className="flex flex-wrap items-center gap-3 mb-4">
        <h1 className="text-2xl font-normal text-slate-800 mr-2">Agenda{filtre && filtre !== viewer?.id ? ` · ${agents[filtre] ?? ""}` : !filtre && isGerant ? " · tous" : !filtre && isChef ? " · équipe" : ""}</h1>
        {(isGerant || isChef) && (
          <select aria-label="Choisir l'agenda d'un commercial" value={filtre || "tous"} onChange={(e) => setSp(e.target.value === viewer?.id ? {} : { agent: e.target.value })} className="rounded-full border border-slate-300 bg-white px-3 py-1.5 text-sm">
            {viewer && <option value={viewer.id}>Mon agenda</option>}
            {Object.entries(agents).filter(([id]) => agentsVisibles.includes(id) && id !== viewer?.id).map(([id, nom]) => <option key={id} value={id}>{nom}</option>)}
            <option value="tous">{isGerant ? "Tous les agendas" : "Toute l'équipe"}</option>
          </select>
        )}
        <button className="px-4 py-1.5 rounded-full border border-slate-300 bg-white text-sm hover:bg-slate-50" onClick={() => { setDebut(lundi(new Date())); setChoix(null); }}>Aujourd'hui</button>
        <div className="flex items-center">
          <button aria-label="Semaine précédente" className="w-9 h-9 rounded-full hover:bg-slate-100 text-lg" onClick={() => decaler(-1)}>‹</button>
          <button aria-label="Semaine suivante" className="w-9 h-9 rounded-full hover:bg-slate-100 text-lg" onClick={() => decaler(1)}>›</button>
        </div>
        <span className="text-lg text-slate-700">{titre}</span>
        <div className="ml-auto flex items-center gap-3 text-sm">
          {autreId ? (
            <span className="text-slate-500 hidden md:inline">
              {autre == null ? "Google : chargement…" : autre.connecte ? `Google de ${agents[autreId] ?? "cet agent"} : ${autre.email ?? "connecté"}` : autre.erreur ? `Google : ${autre.erreur}` : `${agents[autreId] ?? "Cet agent"} n'a pas encore lié son Google Agenda`}
            </span>
          ) : liaison === undefined ? null : liaison ? (
            <span className="text-slate-500 hidden md:inline">Google : {liaison.google_email ?? "connecté"} · <button className="underline" onClick={retirer}>déconnecter</button></span>
          ) : (
            <button className="px-4 py-1.5 rounded-full border border-slate-300 bg-white hover:bg-slate-50" onClick={connecter}>Connecter Google Agenda</button>
          )}
          <button className="px-5 py-2 rounded-full bg-blue-600 text-white shadow hover:bg-blue-700" onClick={() => { setModal(true); setMsg(null); }}>＋ Créer</button>
        </div>
      </div>

      {/* Légende : à venir = couleur du type ; terminé = couleur du résultat */}
      <div className="text-xs text-slate-600 mb-3 space-y-1.5">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <b className="text-slate-500 font-medium w-16">À venir</b>
          {Object.entries(TYPES).map(([k, t]) => <span key={k} className="flex items-center gap-1.5"><Pastille id={t.color} />{t.label}</span>)}
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <b className="text-slate-500 font-medium w-16">Résultat</b>
          <span className="flex items-center gap-1.5"><Pastille id="10" />Gagné (mandat signé, offre, vente)</span>
          <span className="flex items-center gap-1.5"><Pastille id="2" />Réalisé</span>
          <span className="flex items-center gap-1.5"><Pastille id="11" />Sans suite</span>
          <span className="flex items-center gap-1.5"><Pastille id="5" />À traiter (compte rendu manquant)</span>
          <span className="flex items-center gap-1.5"><Pastille id="8" />Annulé</span>
        </div>
      </div>
      {msg && !choix && !modal && <p className="text-sm text-red-600 mb-2">{msg}</p>}

      <div className="bg-white rounded-2xl border border-slate-200 overflow-auto">
        <div className="min-w-[760px]">
          <div className="grid sticky top-0 bg-white z-10 border-b border-slate-200" style={{ gridTemplateColumns: "56px repeat(7, 1fr)" }}>
            <div />
            {jours.map((j) => {
              const auj = memeJour(j, aujourdhui);
              return (
                <div key={j.toISOString()} className="py-2 text-center border-l border-slate-100">
                  <p className={`text-xs uppercase tracking-wide ${auj ? "text-blue-600" : "text-slate-500"}`}>{j.toLocaleDateString("fr-FR", { weekday: "short" })}</p>
                  <p className={`mx-auto mt-0.5 w-9 h-9 leading-9 rounded-full text-xl ${auj ? "bg-blue-600 text-white" : "text-slate-800"}`}>{j.getDate()}</p>
                </div>
              );
            })}
          </div>
          <div className="grid relative" style={{ gridTemplateColumns: "56px repeat(7, 1fr)" }}>
            <div>
              {heures.map((h) => <div key={h} className="text-[11px] text-slate-400 text-right pr-2 -mt-2" style={{ height: PX }}>{h > H0 ? `${h}:00` : ""}</div>)}
            </div>
            {jours.map((j) => (
              <div key={j.toISOString()} className="relative border-l border-slate-100" style={{ height: (H1 - H0) * PX }}>
                {heures.map((h) => <div key={h} className="border-t border-slate-100" style={{ height: PX }} />)}
                {memeJour(j, aujourdhui) && aujourdhui.getHours() >= H0 && aujourdhui.getHours() < H1 && (
                  <div className="absolute left-0 right-0 border-t-2 border-red-500 z-20" style={{ top: (aujourdhui.getHours() + aujourdhui.getMinutes() / 60 - H0) * PX }} />
                )}
                {gEvents.filter((g) => !g.journee && !dejaSync.has(g.id) && memeJour(g.debut, j)).map((g) => {
                  const p = position(g.debut, g.fin); const c = G[g.colorId] ?? { bg: "#f1f5f9", fg: "#334155" };
                  return (
                    <button key={g.id} onClick={() => ouvrir({ type: "google", ...g })}
                      className="absolute left-1 right-1 rounded-md px-1.5 py-0.5 text-left text-xs overflow-hidden border-l-4 border-black/30 hover:brightness-95"
                      style={{ top: p.top, height: p.height, background: c.bg, color: c.fg }}>
                      <span className="font-medium">{g.titre}</span> <span className="opacity-70">{hm(g.debut)}</span>
                    </button>
                  );
                })}
                {rdvs.filter((r) => memeJour(r.debut, j)).map((r) => {
                  const p = position(r.debut, r.fin); const c = G[couleurId(r)];
                  return (
                    <button key={r.id} onClick={() => ouvrir({ kind: "rdv", ...r })}
                      className={`absolute left-1 right-1 rounded-md px-1.5 py-0.5 text-left text-xs overflow-hidden shadow-sm hover:brightness-95 ${r.statut === "annule" ? "line-through" : ""}`}
                      style={{ top: p.top, height: p.height, background: c.bg, color: c.fg }}>
                      <span className="font-medium">{TYPES[r.type]?.label ?? "RDV"} · {r.contacts?.nom_complet ?? ""}</span> <span className="opacity-80">{hm(r.debut)}</span>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
      {gEvents.some((g) => g.journee) && (
        <p className="text-xs text-slate-500 mt-2">Journées entières cette semaine : {gEvents.filter((g) => g.journee).map((g) => g.titre).join(", ")}</p>
      )}

      {/* Détail */}
      {choix && (
        <div className="fixed inset-0 z-40 flex items-end md:items-center justify-center bg-black/20" onClick={() => setChoix(null)}>
          <div className="bg-white rounded-2xl shadow-xl p-5 w-full md:w-[28rem] max-h-[90vh] overflow-auto" onClick={(e) => e.stopPropagation()}>
            {choix.kind === "rdv" ? (
              <>
                <p className="text-lg text-slate-800">{TYPES[choix.type]?.label ?? "RDV"} · {choix.contacts?.nom_complet ?? ""}</p>
                <p className="mt-1 text-sm flex items-center gap-1.5"><Pastille id={couleurId(choix)} />{libelleStatut(choix)}</p>
                <p className="text-sm text-slate-500 mt-1">
                  {new Date(choix.debut).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })} · {hm(choix.debut)}–{hm(choix.fin)}
                </p>
                {choix.lieu && <p className="text-sm text-slate-600 mt-1">📍 {choix.lieu}</p>}
                {choix.contacts?.telephone && <p className="text-sm mt-1"><a className="text-blue-600" href={`tel:${choix.contacts.telephone}`}>{choix.contacts.telephone}</a></p>}
                {(isGerant || isChef) && <p className="text-xs text-slate-400 mt-1">{agents[choix.agent_id]}</p>}

                <label className="block text-sm text-slate-600 mt-4 mb-1">Compte rendu</label>
                <textarea className="w-full border border-slate-300 rounded-lg p-2 text-sm min-h-[90px]" value={retour} onChange={(e) => setRetour(e.target.value)}
                  placeholder="Ce qui s'est passé, points clés, suite prévue…" />
                {msg && <p className="text-xs text-red-600 mt-1">{msg}</p>}

                <div className="flex flex-wrap gap-2 mt-3">
                  {choix.statut !== "annule" && Object.entries(TYPES[choix.type]?.resultats ?? {}).map(([k, l]) => (
                    <button key={k} className="px-3 py-1.5 rounded-full text-sm" style={{ background: G[RESULTATS[k]].bg, color: G[RESULTATS[k]].fg }} onClick={() => appliquer(choix, k)}>{l}</button>
                  ))}
                  {choix.statut !== "prevu" && <button className="px-3 py-1.5 rounded-full border border-slate-300 text-sm" onClick={() => appliquer(choix, "prevu")}>Remettre « à venir »</button>}
                  {choix.statut !== "annule" && <button className="px-3 py-1.5 rounded-full border border-slate-300 text-sm" onClick={() => appliquer(choix, "annule")}>Annuler le RDV</button>}
                </div>
                <div className="flex items-center gap-2 mt-4">
                  <a className="text-sm text-blue-600" target="_blank" rel="noreferrer"
                    href={lienGoogleAgenda({ titre: `${TYPES[choix.type]?.label ?? "RDV"} – ${choix.contacts?.nom_complet ?? ""}`, debut: choix.debut, fin: choix.fin, lieu: choix.lieu })}>Ajouter à Google</a>
                  <button className="ml-auto px-3 py-1.5 text-sm text-slate-500" onClick={() => setChoix(null)}>Fermer</button>
                  <button className="px-4 py-1.5 rounded-full bg-blue-600 text-white text-sm" onClick={() => sauverRetour(choix)}>Enregistrer le compte rendu</button>
                </div>
              </>
            ) : (
              <>
                <p className="text-lg text-slate-800">{choix.titre}</p>
                <p className="text-sm text-slate-500 mt-1">{new Date(choix.debut).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })} · {hm(choix.debut)}–{hm(choix.fin)}</p>
                {choix.lieu && <p className="text-sm text-slate-600 mt-1">📍 {choix.lieu}</p>}
                {choix.retour && <p className="text-sm text-slate-700 mt-3 whitespace-pre-line">{choix.retour}</p>}
                <div className="flex justify-end mt-4"><button className="px-3 py-1.5 text-sm text-slate-500" onClick={() => setChoix(null)}>Fermer</button></div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Création */}
      {modal && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/30" onClick={() => setModal(false)}>
          <form onSubmit={ajouter} className="bg-white rounded-2xl shadow-xl p-6 w-full max-w-md mx-4 space-y-3" onClick={(e) => e.stopPropagation()}>
            <p className="text-lg text-slate-800">Nouveau rendez-vous</p>
            <div className="flex flex-wrap gap-2">
              {Object.entries(TYPES).map(([k, t]) => (
                <button type="button" key={k} onClick={() => setForm({ ...form, type: k })}
                  className="px-3 py-1.5 rounded-full text-sm border flex items-center gap-1.5"
                  style={form.type === k ? { background: G[t.color].bg, color: G[t.color].fg, borderColor: G[t.color].bg } : { borderColor: "#cbd5e1", color: "#475569" }}>
                  <Pastille id={t.color} />{t.label}
                </button>
              ))}
            </div>
            <select className="w-full border-b border-slate-300 py-2 bg-transparent" value={form.contact_id} onChange={(e) => setForm({ ...form, contact_id: e.target.value })} required>
              <option value="">Choisir un contact…</option>
              {contacts.map((c) => <option key={c.id} value={c.id}>{c.nom_complet}</option>)}
            </select>
            <input type="datetime-local" className="w-full border-b border-slate-300 py-2" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} required />
            <input className="w-full border-b border-slate-300 py-2" placeholder="Lieu" value={form.lieu} onChange={(e) => setForm({ ...form, lieu: e.target.value })} />
            {msg && <p className="text-xs text-red-600">{msg}</p>}
            <p className="text-xs text-slate-400">Durée : 1 h{liaison ? " · ajouté aussi à ton Google Agenda" : ""}</p>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" className="px-4 py-2 text-sm text-slate-600" onClick={() => setModal(false)}>Annuler</button>
              <button className="px-5 py-2 rounded-full bg-blue-600 text-white text-sm">Enregistrer</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
