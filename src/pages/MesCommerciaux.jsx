import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useCurrentAgent } from "@/context/CurrentAgentContext";
import { useParametres } from "@/hooks/useParametres";
import { supabase } from "@/supabaseClient";
import { enrichirMandatCommission } from "@/lib/commission";
import { parseDepartements } from "@/lib/gerant/agents";
import { formatEuro } from "@/utils/formatEuro";

const VENDUS = ["Vendu", "Livré / garantie activée"];
const CONTRATS = { VDI: "VDI", CDI_essai: "CDI période d'essai", CDI_confirme: "CDI confirmé" };
const VIDE = { prenom: "", nom: "", email: "", telephone: "", secteur: "", departements: "", statut_contrat: "", chef_id: "" };

async function actionEquipe(action, params = {}) {
  const { data, error } = await supabase.functions.invoke("equipe-actions", {
    body: { action, params: { ...params, redirect_to: `${window.location.origin}/definir-mot-de-passe` } },
  });
  if (error) {
    let msg = error.message;
    try { const j = await error.context?.json?.(); if (j?.error) msg = j.error; } catch { /* ignore */ }
    throw new Error(msg);
  }
  if (!data?.ok) throw new Error(data?.error || "Action impossible");
  return data.result;
}

function Avatar({ a, size = "h-16 w-16", texte = "text-xl" }) {
  if (a.photo_url) return <img src={a.photo_url} alt="" className={`${size} rounded-full object-cover shrink-0`} />;
  const ini = `${(a.prenom || "?")[0]}${(a.nom || "")[0] ?? ""}`.toUpperCase();
  return <div className={`${size} ${texte} rounded-full bg-blue-100 text-blue-700 font-semibold flex items-center justify-center shrink-0`}>{ini}</div>;
}

function Formulaire({ init, titre, onSubmit, onCancel, gerant, chefs, edition }) {
  const [f, setF] = useState(init);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const envoyer = async (e) => {
    e.preventDefault();
    setErr("");
    const { departements, invalides } = parseDepartements(f.departements);
    if (invalides.length) return setErr(`Départements invalides : ${invalides.join(", ")}`);
    setBusy(true);
    try { await onSubmit({ ...f, departements }); } catch (x) { setErr(x.message); } finally { setBusy(false); }
  };
  return (
    <form onSubmit={envoyer} className="glass-card p-5 space-y-4">
      <h3 className="font-semibold text-slate-900">{titre}</h3>
      {err && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{err}</div>}
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm">Prénom *<input required className="glass-input" value={f.prenom} onChange={set("prenom")} /></label>
        <label className="text-sm">Nom *<input required className="glass-input" value={f.nom} onChange={set("nom")} /></label>
        <label className="text-sm">E-mail *<input required={!edition} disabled={edition} type="email" className="glass-input" value={f.email} onChange={set("email")} /></label>
        <label className="text-sm">Téléphone<input className="glass-input" value={f.telephone} onChange={set("telephone")} /></label>
        <label className="text-sm">Secteur<input className="glass-input" value={f.secteur} onChange={set("secteur")} placeholder="ex. Dunkerque" /></label>
        <label className="text-sm">Départements<input className="glass-input" value={f.departements} onChange={set("departements")} placeholder="59, 62" /></label>
        <label className="text-sm">Contrat
          <select className="glass-input" value={f.statut_contrat} onChange={set("statut_contrat")}>
            <option value="">—</option>
            {Object.entries(CONTRATS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        {gerant && !edition && (
          <label className="text-sm">Chef de secteur *
            <select required className="glass-input" value={f.chef_id} onChange={set("chef_id")}>
              <option value="">Choisir…</option>
              {chefs.map((c) => <option key={c.id} value={c.id}>{c.prenom} {c.nom}</option>)}
            </select>
          </label>
        )}
      </div>
      <div className="flex gap-2 justify-end">
        <button type="button" onClick={onCancel} className="glass-btn px-4 py-2">Annuler</button>
        <button disabled={busy} className="glass-btn-primary px-4 py-2 disabled:opacity-60">{busy ? "…" : edition ? "Enregistrer" : "Créer le profil"}</button>
      </div>
    </form>
  );
}

/** Espace chef de secteur : une carte par commercial, avec ajout / modification / photo / archivage / suppression. */
export default function MesCommerciaux() {
  const { agent: moi, isGerant } = useCurrentAgent();
  const P = useParametres();
  const [liste, setListe] = useState([]);
  const [chefs, setChefs] = useState([]);
  const [mandats, setMandats] = useState([]);
  const [objs, setObjs] = useState([]);
  const [cx, setCx] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(null); // {mode:'creer'} | {mode:'editer', a}
  const [archives, setArchives] = useState(false);
  const [msg, setMsg] = useState(null);
  const [demandes, setDemandes] = useState([]);
  const [acces, setAcces] = useState(null); // {nom, lien}
  const fileRef = useRef(null);
  const [photoPour, setPhotoPour] = useState(null);

  const mois = useMemo(() => {
    const d = new Date();
    return { debut: new Date(d.getFullYear(), d.getMonth(), 1), fin: new Date(d.getFullYear(), d.getMonth() + 1, 1), cle: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01` };
  }, []);

  const charger = useCallback(async () => {
    if (!moi) return;
    let q = supabase.from("agents").select("id, prenom, nom, email, telephone, secteur, departements, statut_contrat, actif, photo_url, superviseur_id, simulation").eq("role", "commercial").order("prenom");
    if (!isGerant) q = q.eq("superviseur_id", moi.id);
    const [{ data: ag }, { data: ch }] = await Promise.all([q, supabase.from("agents").select("id, prenom, nom").eq("role", "chef_secteur")]);
    const ids = (ag ?? []).map((a) => a.id);
    const { data: dm } = await supabase.from("demandes_suppression_agents").select("id, agent_id, agent_nom, motif, created_at, demandeur_id").eq("statut", "en_attente").order("created_at");
    setDemandes(dm ?? []);
    setListe(ag ?? []); setChefs(ch ?? []);
    if (ids.length) {
      const [m, o, c] = await Promise.all([
        supabase.from("mandats").select("id, agent_id, statut, prix_net_vendeur, prix_affiche, commission_ttc, date_vente").in("agent_id", ids).in("statut", VENDUS).gte("date_vente", mois.debut.toISOString().slice(0, 10)).limit(2000),
        supabase.from("objectifs_agents").select("agent_id, ca_cible").in("agent_id", ids).eq("mois", mois.cle),
        supabase.from("connexions_agents").select("agent_id, derniere_activite, debut").in("agent_id", ids).order("debut", { ascending: false }).limit(1500),
      ]);
      setMandats((m.data ?? []).map(enrichirMandatCommission)); setObjs(o.data ?? []); setCx(c.data ?? []);
    }
    setLoading(false);
  }, [moi, isGerant, mois]);

  useEffect(() => { charger(); }, [charger]);

  const stats = (a) => {
    const v = mandats.filter((m) => m.agent_id === a.id && m.date_vente && m.date_vente.slice(0, 10) < mois.fin.toISOString().slice(0, 10));
    const caHt = v.reduce((s, m) => s + (Number(m.ca_ht) || 0), 0);
    const cible = Number(objs.find((o) => o.agent_id === a.id)?.ca_cible) || P.objectif_ca_ht_defaut;
    const last = cx.find((c) => c.agent_id === a.id);
    return { ventes: v.length, caHt, cible, pct: Math.round((caHt / Math.max(cible, 1)) * 100), last: last?.derniere_activite || last?.debut };
  };

  const notifier = (t, ok = true) => { setMsg({ t, ok }); setTimeout(() => setMsg(null), 6000); };
  const run = async (fn, okMsg) => { try { await fn(); await charger(); if (okMsg) notifier(okMsg); } catch (e) { notifier(e.message, false); } };

  const creer = async (f) => {
    const r = await actionEquipe("creer", { ...f, chef_id: f.chef_id || undefined });
    setForm(null); await charger();
    setAcces({ nom: `${f.prenom} ${f.nom}`, lien: r.lien_acces });
  };
  const editer = async (a, f) => {
    const patch = { prenom: f.prenom.trim(), nom: f.nom.trim(), telephone: f.telephone.trim() || null, secteur: f.secteur.trim() || null, departements: f.departements, statut_contrat: f.statut_contrat || null };
    const { error } = await supabase.from("agents").update(patch).eq("id", a.id);
    if (error) throw error;
    setForm(null); await charger(); notifier("Profil mis à jour");
  };
  const archiver = (a) => window.confirm(`Archiver ${a.prenom} ${a.nom} ? Il ne pourra plus se connecter (réversible, son historique est conservé).`) && run(() => actionEquipe("archiver", { agent_id: a.id }), "Profil archivé");
  const supprimer = (a) => {
    if (!isGerant) {
      if (demandes.some((d) => d.agent_id === a.id)) return notifier("Une demande est déjà en attente pour ce profil", false);
      const motif = window.prompt(`Demande de suppression de ${a.prenom} ${a.nom}.\nElle sera envoyée au gérant, qui devra la valider. Motif (facultatif) :`);
      if (motif === null) return;
      return run(() => actionEquipe("demander_suppression", { agent_id: a.id, motif }), "Demande envoyée au gérant — rien n'est supprimé tant qu'il n'a pas validé");
    }
    const nom = window.prompt(`Suppression DÉFINITIVE de ${a.prenom} ${a.nom}.\nPour confirmer, tape son nom complet :`);
    if (nom === null) return;
    return run(() => actionEquipe("supprimer", { agent_id: a.id, confirm: true, confirm_nom: nom }), "Profil supprimé");
  };
  const traiter = (d, decision) => {
    if (decision === "approuver" && !window.confirm(`Valider la suppression définitive de ${d.agent_nom} ?`)) return;
    return run(() => actionEquipe("traiter_suppression", { demande_id: d.id, decision, confirm: true }), decision === "approuver" ? "Profil supprimé" : "Demande refusée");
  };
  const lien = (a) => run(async () => { const r = await actionEquipe("lien_acces", { agent_id: a.id }); setAcces({ nom: `${a.prenom} ${a.nom}`, lien: r.lien_acces }); });

  const televerser = async (e) => {
    const file = e.target.files?.[0]; const a = photoPour; e.target.value = "";
    if (!file || !a) return;
    if (!file.type.startsWith("image/")) return notifier("Choisis une image (JPG, PNG…)", false);
    if (file.size > 5 * 1024 * 1024) return notifier("Image trop lourde (5 Mo max)", false);
    await run(async () => {
      const ext = (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "");
      const chemin = `${a.id}/${Date.now()}.${ext}`;
      const { error } = await supabase.storage.from("photo-profil").upload(chemin, file, { upsert: true, contentType: file.type });
      if (error) throw error;
      await actionEquipe("set_photo", { agent_id: a.id, chemin });
    }, "Photo mise à jour");
  };
  const retirerPhoto = (a) => run(() => actionEquipe("set_photo", { agent_id: a.id, chemin: null }), "Photo retirée");

  if (loading) return <div className="glass-card p-6">Chargement…</div>;

  const actifs = liste.filter((a) => a.actif !== false);
  const inactifs = liste.filter((a) => a.actif === false);
  const base = isGerant ? "/gerant/equipe" : "/equipe";
  const formInit = form?.mode === "editer"
    ? { ...VIDE, ...Object.fromEntries(Object.entries(form.a).map(([k, v]) => [k, v ?? ""])), departements: (form.a.departements ?? []).join(", ") }
    : { ...VIDE, chef_id: isGerant ? "" : moi.id };

  const Carte = ({ a, archive }) => {
    const s = stats(a);
    const couleur = s.pct >= 100 ? "bg-emerald-500" : s.pct >= 66 ? "bg-blue-600" : "bg-amber-500";
    return (
      <div className={`glass-card p-5 space-y-4 ${archive ? "opacity-70" : ""}`}>
        <div className="flex items-center gap-4">
          <div className="relative group">
            <Avatar a={a} />
            <button onClick={() => { setPhotoPour(a); fileRef.current?.click(); }} title="Changer la photo" className="absolute inset-0 rounded-full bg-black/50 text-white text-xs opacity-0 group-hover:opacity-100 transition flex items-center justify-center">📷</button>
          </div>
          <div className="min-w-0">
            <Link to={`${base}/${a.id}`} className="font-semibold text-slate-900 hover:underline block truncate">{a.prenom} {a.nom}</Link>
            <div className="text-xs text-slate-500 truncate">{CONTRATS[a.statut_contrat] ?? "Contrat non renseigné"}{a.secteur ? ` · ${a.secteur}` : ""}</div>
            {a.simulation && <span className="text-[10px] px-1.5 rounded bg-slate-200 text-slate-600">simulation</span>}
          </div>
        </div>
        {!archive && (
          <div>
            <div className="flex justify-between text-xs text-slate-600 mb-1"><span>{formatEuro(s.caHt)} / {formatEuro(s.cible)} HT</span><span className={s.pct > 100 ? "font-bold text-orange-600" : ""}>{s.pct > 100 ? `🚀 +${s.pct - 100} %` : `${s.pct} %`}</span></div>
            <div className="h-2 rounded-full bg-slate-200 overflow-hidden"><div className={`h-full ${couleur}`} style={{ width: `${Math.min(s.pct, 100)}%` }} /></div>
            <div className="text-xs text-slate-500 mt-1">{s.ventes} vente{s.ventes > 1 ? "s" : ""} ce mois{P.ventes_min ? ` (min. ${P.ventes_min})` : ""}</div>
          </div>
        )}
        <div className="text-xs text-slate-600 space-y-0.5">
          {a.email && <div className="truncate">✉️ {a.email}</div>}
          {a.telephone && <div>📞 {a.telephone}</div>}
          {a.departements?.length > 0 && <div>📍 Dép. {a.departements.join(", ")}</div>}
          <div>🟢 Dernière connexion : {s.last ? new Date(s.last).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" }) : "jamais"}</div>
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          <Link to={`${base}/${a.id}`} className="glass-btn px-3 py-1.5">Fiche</Link>
          <Link to={`/agenda?agent=${a.id}`} className="glass-btn px-3 py-1.5">📅 Agenda</Link>
          <button onClick={() => setForm({ mode: "editer", a })} className="glass-btn px-3 py-1.5">Modifier</button>
          {a.photo_url && <button onClick={() => retirerPhoto(a)} className="glass-btn px-3 py-1.5">Retirer photo</button>}
          {!archive && a.email && <button onClick={() => lien(a)} className="glass-btn px-3 py-1.5">🔑 Lien d'accès</button>}
          {archive
            ? <button onClick={() => run(() => actionEquipe("reactiver", { agent_id: a.id }), "Profil réactivé")} className="glass-btn px-3 py-1.5">Réactiver</button>
            : <button onClick={() => archiver(a)} className="glass-btn px-3 py-1.5">Archiver</button>}
          <button onClick={() => supprimer(a)} className="px-3 py-1.5 rounded-lg border border-red-200 text-red-700 hover:bg-red-50">{isGerant ? "Supprimer" : demandes.some((d) => d.agent_id === a.id) ? "Suppression demandée…" : "Demander la suppression"}</button>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6 p-4 md:p-6">
      <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={televerser} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="glass-heading">{isGerant ? "Profils des commerciaux" : "Mes commerciaux"}</h1>
          <p className="text-sm glass-muted">{actifs.length} actif{actifs.length > 1 ? "s" : ""} · objectif du mois en CA HT</p>
        </div>
        <button onClick={() => setForm({ mode: "creer" })} className="glass-btn-primary px-4 py-2">＋ Ajouter un commercial</button>
      </div>

      {msg && <div role="status" className={`rounded-lg border px-4 py-2 text-sm ${msg.ok ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-red-200 bg-red-50 text-red-800"}`}>{msg.t}</div>}

      {isGerant && demandes.length > 0 && (
        <div className="glass-card p-5 space-y-3 border border-amber-300">
          <div className="font-semibold text-amber-800">⚠️ Demandes de suppression à valider ({demandes.length})</div>
          {demandes.map((d) => (
            <div key={d.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <div><b>{d.agent_nom}</b>{d.motif ? ` — « ${d.motif} »` : ""} <span className="text-xs text-slate-500">({new Date(d.created_at).toLocaleDateString("fr-FR")})</span></div>
              <div className="flex gap-2"><button onClick={() => traiter(d, "refuser")} className="glass-btn px-3 py-1.5">Refuser</button><button onClick={() => traiter(d, "approuver")} className="px-3 py-1.5 rounded-lg border border-red-200 text-red-700 hover:bg-red-50">Valider la suppression</button></div>
            </div>
          ))}
        </div>
      )}

      {acces && (
        <div className="glass-card p-5 space-y-2 border border-blue-200">
          <div className="font-semibold">Accès de {acces.nom}</div>
          {acces.lien ? (
            <>
              <p className="text-sm text-slate-600">Envoie-lui ce lien : il choisira son mot de passe lui-même puis pourra se connecter. Valable une durée limitée ; tu peux en regénérer un avec « 🔑 Lien d'accès ».</p>
              <input readOnly value={acces.lien} onFocus={(e) => e.target.select()} className="glass-input text-xs" />
              <div className="flex gap-2"><button className="glass-btn px-3 py-1.5 text-sm" onClick={() => navigator.clipboard?.writeText(acces.lien).then(() => notifier("Lien copié"))}>Copier</button><button className="glass-btn px-3 py-1.5 text-sm" onClick={() => setAcces(null)}>Fermer</button></div>
            </>
          ) : <p className="text-sm">Lien indisponible.</p>}
        </div>
      )}

      {form && (
        <Formulaire
          key={form.a?.id ?? "new"}
          init={formInit}
          titre={form.mode === "creer" ? "Nouveau commercial" : `Modifier ${form.a.prenom} ${form.a.nom}`}
          edition={form.mode === "editer"}
          gerant={isGerant} chefs={chefs}
          onCancel={() => setForm(null)}
          onSubmit={(f) => (form.mode === "creer" ? creer(f) : editer(form.a, f))}
        />
      )}

      {actifs.length === 0 ? (
        <div className="glass-card p-8 text-center text-slate-600">Aucun commercial pour l'instant. Clique sur « Ajouter un commercial » pour créer le premier profil.</div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{actifs.map((a) => <Carte key={a.id} a={a} />)}</div>
      )}

      {inactifs.length > 0 && (
        <div className="space-y-3">
          <button onClick={() => setArchives((x) => !x)} className="text-sm text-slate-600 underline">{archives ? "Masquer" : "Voir"} les profils archivés ({inactifs.length})</button>
          {archives && <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{inactifs.map((a) => <Carte key={a.id} a={a} archive />)}</div>}
        </div>
      )}
    </div>
  );
}
