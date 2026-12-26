import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ExternalLink } from "lucide-react";
import { supabase } from "@/supabaseClient";
import { useCurrentAgent } from "@/context/CurrentAgentContext";
import { marques, carburants } from "@/lib/mandatListes";
import { bilanMandats, etatFeu, netConseille, positionPrix } from "@/lib/feuxVerts";

const euro = (n) => (n == null || n === "" ? "Non renseigné" : `${Number(n).toLocaleString("fr-FR")} €`);
const dateFr = (d, h) => (d ? new Date(d).toLocaleString("fr-FR", h ? { dateStyle: "short", timeStyle: "short" } : { dateStyle: "short" }) : "");
const ETATS = {
  en_attente: ["En attente", "conf-attente"], valide: ["Feu vert", "conf-ok"], refuse: ["Refusé", "conf-non"],
  expire: ["Expiré", "conf-attente"], annule: ["Annulé", "conf-attente"], utilise: ["Mandat créé", "conf-ok"],
};
const NIVEAUX = { bon: ["Au prix du marché ou en dessous", "conf-ok"], limite: ["Légèrement au-dessus du marché", "conf-attente"], cher: ["Trop cher", "conf-non"], inconnu: ["Valeur de marché manquante", "conf-attente"] };
const VIDE = { vendeur_nom: "", marque: "", modele: "", version: "", annee: "", kilometrage: "", energie: "", boite: "", ville: "", annonce_url: "", prix_demande: "", valeur_marche: "", valeur_basse: null, valeur_haute: null, comparables: [], prix_net_propose: "", motif: "", rdv_le: "", avis_id: null };
const entier = (v) => (v === "" || v == null ? null : Math.round(Number(v)));

function Champ({ label, children, large }) {
  return <label className={`block text-sm ${large ? "sm:col-span-2" : ""}`}><span className="block mb-1 font-medium">{label}</span>{children}</label>;
}

function Prix({ net, marche, seuil }) {
  const p = positionPrix(net, marche, seuil);
  return (
    <div className="feu-prix">
      <div><span>Net vendeur</span><strong>{euro(net || null)}</strong></div>
      <div><span>Commission</span><strong>{euro(p.commission || null)}</strong></div>
      <div><span>Prix affiché</span><strong>{euro(p.prixAffiche || null)}</strong></div>
      <div><span>Valeur de marché</span><strong>{euro(marche || null)}</strong></div>
      <p className={`conf-etat ${NIVEAUX[p.niveau][1]}`}>{NIVEAUX[p.niveau][0]}{p.ecartPct != null ? ` (${p.ecartPct > 0 ? "+" : ""}${String(p.ecartPct).replace(".", ",")} %)` : ""}</p>
    </div>
  );
}

/** Feu vert avant mandat : demande de prix, décision du responsable, autonomie des commerciaux. */
export default function FeuxVerts() {
  const { agent, isGerant, isChef } = useCurrentAgent();
  const responsable = isGerant || isChef;
  const { state } = useLocation();
  const navigate = useNavigate();
  const [onglet, setOnglet] = useState(state?.avis ? "demande" : responsable ? "valider" : "miennes");
  const [liste, setListe] = useState(null);
  const [noms, setNoms] = useState({});
  const [autonome, setAutonome] = useState(false);
  const [seuil, setSeuil] = useState(5);
  const [form, setForm] = useState(() => (state?.avis ? { ...VIDE, ...state.avis } : VIDE));
  const [msg, setMsg] = useState(null);
  const [occupe, setOccupe] = useState(false);

  const charger = useCallback(async () => {
    const [f, a, p, s] = await Promise.all([
      supabase.from("feux_verts").select("*").order("created_at", { ascending: false }).limit(300),
      supabase.from("agents").select("id, prenom, nom"),
      supabase.rpc("prix_a_valider", { p_agent: agent?.id }),
      supabase.from("parametres_crm").select("valeur").eq("cle", "feu_vert_ecart_pct").maybeSingle(),
    ]);
    if (f.error) setMsg({ ok: false, t: "Les demandes n'ont pas pu être chargées. Rechargez la page." });
    setListe(f.data ?? []);
    setNoms(Object.fromEntries((a.data ?? []).map((x) => [x.id, `${x.prenom} ${x.nom}`])));
    setAutonome(p.data === false);
    if (s.data?.valeur) setSeuil(Number(s.data.valeur));
  }, [agent?.id]);
  useEffect(() => { if (agent?.id) charger(); }, [agent?.id, charger]);

  const faire = async (fn, ok) => {
    setOccupe(true); setMsg(null);
    try { await fn(); await charger(); window.dispatchEvent(new Event("feux-verts:maj")); setMsg({ ok: true, t: ok }); return true; }
    catch (e) { setMsg({ ok: false, t: e.message ?? "Une erreur est survenue." }); return false; }
    finally { setOccupe(false); }
  };
  const rpc = async (nom, args) => { const { error } = await supabase.rpc(nom, args); if (error) throw error; };

  const envoyer = async (e) => {
    e.preventDefault();
    const net = entier(form.prix_net_propose);
    const ok = await faire(async () => {
      const { error } = await supabase.from("feux_verts").insert({
        ...form, modele: form.modele.trim(), annee: entier(form.annee), kilometrage: entier(form.kilometrage), prix_demande: entier(form.prix_demande),
        valeur_marche: entier(form.valeur_marche), prix_net_propose: net, commission_ttc: positionPrix(net, null).commission,
        rdv_le: form.rdv_le ? new Date(form.rdv_le).toISOString() : null, annonce_url: /^https?:\/\//.test(form.annonce_url) ? form.annonce_url : null, agent_id: agent.id,
      });
      if (error) throw error;
    }, autonome ? "Vous êtes autonome : feu vert immédiat. Vous pouvez créer le mandat." : "Demande envoyée à votre responsable et au gérant.");
    if (ok) { setForm(VIDE); setOnglet("miennes"); navigate("/feux-verts", { replace: true, state: null }); }
  };

  const refaire = (f) => { setForm({ ...VIDE, ...Object.fromEntries(Object.keys(VIDE).map((k) => [k, f[k] ?? VIDE[k]])), rdv_le: "" }); setOnglet("demande"); setMsg(null); };

  if (!liste) return <div className="glass-page glass-page-inner"><p className="glass-muted">{msg ? msg.t : "Chargement…"}</p></div>;
  const aValider = liste.filter((f) => f.statut === "en_attente" && f.agent_id !== agent.id);
  const miennes = liste.filter((f) => f.agent_id === agent.id);
  const traitees = liste.filter((f) => f.statut !== "en_attente" && f.agent_id !== agent.id);
  const onglets = [
    ...(responsable ? [["valider", `À valider (${aValider.length})`]] : []),
    ["miennes", "Mes demandes"], ["demande", "Nouvelle demande"],
    ...(responsable ? [["traitees", "Traitées"], ["autonomie", "Autonomie"]] : []),
  ];
  const conseil = netConseille(form.valeur_marche);
  const maj = (k) => (e) => setForm((x) => ({ ...x, [k]: e.target.value }));

  return (
    <div className="glass-page glass-page-inner space-y-4">
      <div>
        <h1 className="glass-heading">Feu vert avant mandat</h1>
        <p className="glass-muted text-sm">Le prix net vendeur maximum est fixé avant le rendez-vous. Sur place, vous savez tout de suite si vous pouvez faire signer.</p>
      </div>
      <div className="feu-onglets" role="tablist">
        {onglets.map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={onglet === k} onClick={() => { setOnglet(k); setMsg(null); }}>{l}</button>)}
      </div>
      {msg && <p role="status" className={`${msg.ok ? "est-msg-ok" : "est-msg-err"} rounded-lg p-2.5 text-sm`}>{msg.t}</p>}

      {onglet === "valider" && (aValider.length === 0
        ? <p className="glass-card p-6 text-sm">Aucune demande en attente.</p>
        : aValider.map((f) => <Demande key={f.id} f={f} nom={noms[f.agent_id]} seuil={seuil} occupe={occupe}
            decider={(okk, max, rep) => faire(() => rpc("feu_vert_decider", { p_id: f.id, p_ok: okk, p_prix_max: okk ? max : null, p_reponse: rep || null }), okk ? "Feu vert envoyé." : "Refus envoyé.")} />))}

      {onglet === "miennes" && (miennes.length === 0
        ? <div className="glass-card p-6 text-sm space-y-3"><p>Vous n'avez encore rien demandé. Le plus simple est de partir d'une estimation : le prix du marché et les annonces comparables suivent automatiquement.</p><Link to="/estimation" className="glass-btn-primary inline-flex">Faire une estimation</Link></div>
        : miennes.map((f) => <Demande key={f.id} f={f} seuil={seuil} moi occupe={occupe} refaire={() => refaire(f)}
            annuler={() => window.confirm("Annuler cette demande ?") && faire(() => rpc("feu_vert_annuler", { p_id: f.id }), "Demande annulée.")} />))}

      {onglet === "traitees" && (traitees.length === 0 ? <p className="glass-card p-6 text-sm">Aucune demande traitée.</p> : traitees.map((f) => <Demande key={f.id} f={f} nom={noms[f.agent_id]} seuil={seuil} />))}

      {onglet === "autonomie" && <Autonomie noms={noms} moi={agent} isGerant={isGerant} faire={faire} rpc={rpc} occupe={occupe} />}

      {onglet === "demande" && (
        <form onSubmit={envoyer} className="glass-card p-4 sm:p-6 space-y-5">
          {autonome && <p className="est-msg-ok rounded-lg p-2.5 text-sm">Vous êtes autonome : le feu vert est immédiat. Un véhicule entré trop cher reste à vos frais, comme prévu au contrat.</p>}
          <div className="grid sm:grid-cols-2 gap-4">
            <Champ label="Marque *"><select required className="glass-input" value={form.marque} onChange={maj("marque")}><option value="">Choisir</option>{marques.map((m) => <option key={m}>{m}</option>)}{form.marque && !marques.includes(form.marque) && <option>{form.marque}</option>}</select></Champ>
            <Champ label="Modèle *"><input required className="glass-input" value={form.modele} onChange={maj("modele")} /></Champ>
            <Champ label="Version"><input className="glass-input" value={form.version} onChange={maj("version")} /></Champ>
            <Champ label="Année *"><input required type="number" min="1950" max={new Date().getFullYear() + 1} className="glass-input" value={form.annee} onChange={maj("annee")} /></Champ>
            <Champ label="Kilométrage *"><input required type="number" min="0" className="glass-input" value={form.kilometrage} onChange={maj("kilometrage")} /></Champ>
            <Champ label="Carburant"><select className="glass-input" value={form.energie} onChange={maj("energie")}><option value="">Choisir</option>{carburants.map((c) => <option key={c}>{c}</option>)}{form.energie && !carburants.includes(form.energie) && <option>{form.energie}</option>}</select></Champ>
            <Champ label="Nom du vendeur"><input className="glass-input" value={form.vendeur_nom} onChange={maj("vendeur_nom")} /></Champ>
            <Champ label="Rendez-vous prévu le"><input type="datetime-local" className="glass-input" value={form.rdv_le} onChange={maj("rdv_le")} /></Champ>
            <Champ label="Lien de l'annonce" large><input type="url" className="glass-input" placeholder="https://" value={form.annonce_url} onChange={maj("annonce_url")} /></Champ>
            <Champ label="Prix demandé par le vendeur"><input type="number" min="0" className="glass-input" value={form.prix_demande} onChange={maj("prix_demande")} /></Champ>
            <Champ label="Valeur de marché (prix affiché) *"><input required type="number" min="500" className="glass-input" value={form.valeur_marche} onChange={maj("valeur_marche")} /></Champ>
          </div>
          <p className="text-sm glass-muted">
            {form.comparables.length > 0 ? `Valeur calculée sur ${form.comparables.length} véhicule${form.comparables.length > 1 ? "s" : ""} comparable${form.comparables.length > 1 ? "s" : ""}, joint${form.comparables.length > 1 ? "s" : ""} à la demande.` : <>Pas de valeur sous la main ? <Link className="underline font-semibold" to="/estimation">Faites d'abord une estimation</Link> : elle se remplit toute seule.</>}
          </p>
          <div className="space-y-3">
            <Champ label="Prix net vendeur maximum que vous proposez *"><input required type="number" min="1" className="glass-input sm:max-w-xs" value={form.prix_net_propose} onChange={maj("prix_net_propose")} /></Champ>
            {conseil && <p className="text-sm">Pour s'afficher au prix du marché : <strong>{euro(conseil)} net vendeur</strong>. <button type="button" className="underline font-semibold min-h-[32px]" onClick={() => setForm((x) => ({ ...x, prix_net_propose: String(conseil) }))}>Utiliser ce prix</button></p>}
            <Prix net={entier(form.prix_net_propose)} marche={entier(form.valeur_marche)} seuil={seuil} />
          </div>
          <Champ label="Pourquoi ce prix ? (options, état, entretien)"><textarea rows={3} className="glass-input" value={form.motif} onChange={maj("motif")} /></Champ>
          <button disabled={occupe} className="glass-btn-primary">{occupe ? "Envoi…" : autonome ? "Enregistrer et créer le mandat ensuite" : "Demander le feu vert"}</button>
        </form>
      )}
    </div>
  );
}

function Demande({ f, nom, seuil, moi, decider, refaire, annuler, occupe }) {
  const etat = etatFeu(f);
  const [max, setMax] = useState(String(f.prix_net_propose));
  const [rep, setRep] = useState("");
  const conseil = netConseille(f.valeur_marche);
  return (
    <article className="glass-card p-4 sm:p-5 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-semibold text-lg">{f.marque} {f.modele} {f.annee}</h2>
          <p className="text-sm glass-muted">{[f.version, f.kilometrage != null && `${f.kilometrage.toLocaleString("fr-FR")} km`, f.energie, nom && `par ${nom}`, f.rdv_le && `rendez-vous le ${dateFr(f.rdv_le, true)}`].filter(Boolean).join(", ")}</p>
        </div>
        <span className={`conf-etat ${ETATS[etat][1]}`}>{ETATS[etat][0]}{f.automatique && etat === "valide" ? " (autonome)" : ""}</span>
      </div>
      <Prix net={decider ? entier(max) : f.prix_net_max ?? f.prix_net_propose} marche={f.valeur_marche} seuil={seuil} />
      {f.prix_demande != null && <p className="text-sm">Le vendeur demande {euro(f.prix_demande)}. Proposé : {euro(f.prix_net_propose)} net.</p>}
      {f.motif && <p className="text-sm"><strong>Explication :</strong> {f.motif}</p>}
      {f.annonce_url && <a href={f.annonce_url} target="_blank" rel="noopener noreferrer" className="text-sm underline inline-flex items-center gap-1 min-h-[32px]">Voir l'annonce <ExternalLink size={14} aria-hidden="true" /></a>}
      {f.comparables?.length > 0 && (
        <details className="text-sm"><summary className="cursor-pointer font-medium min-h-[32px]">{f.comparables.length} véhicules comparables</summary>
          <ul className="mt-2 space-y-1">{f.comparables.map((c, i) => <li key={i}>{c.libelle}, {c.annee}, {Number(c.km ?? 0).toLocaleString("fr-FR")} km : <strong>{euro(c.prix)}</strong></li>)}</ul>
        </details>
      )}
      {f.reponse && <p className="text-sm"><strong>Réponse :</strong> {f.reponse}</p>}

      {decider && (
        <div className="space-y-3 pt-1">
          <div className="grid sm:grid-cols-2 gap-3">
            <Champ label="Prix net vendeur maximum accordé"><input type="number" min="1" className="glass-input" value={max} onChange={(e) => setMax(e.target.value)} /></Champ>
            <Champ label="Message (obligatoire pour refuser)"><input className="glass-input" value={rep} onChange={(e) => setRep(e.target.value)} /></Champ>
          </div>
          {conseil && String(conseil) !== max && <button type="button" className="text-sm underline font-semibold min-h-[32px]" onClick={() => setMax(String(conseil))}>Mettre au prix du marché : {euro(conseil)}</button>}
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={occupe || !(Number(max) > 0)} className="glass-btn-primary" onClick={() => decider(true, entier(max), rep)}>Donner le feu vert à {euro(entier(max))}</button>
            <button type="button" disabled={occupe || !rep.trim()} className="glass-btn-secondary" onClick={() => decider(false, null, rep)}>Refuser</button>
          </div>
        </div>
      )}

      {moi && etat === "valide" && (
        <>
          <p className="est-msg-ok rounded-lg p-2.5 text-sm">Vous pouvez faire signer jusqu'à <strong>{euro(f.prix_net_max)} net vendeur</strong>, avant le {dateFr(f.expire_le)}. Au-delà, ne signez pas : demandez un nouveau feu vert.</p>
          <details className="text-sm"><summary className="cursor-pointer font-medium min-h-[32px]">Quoi dire au vendeur</summary>
            <ul className="mt-2 space-y-1.5 list-disc pl-5">
              <li>« Vous touchez {euro(f.prix_net_max)} maximum, net pour vous. C'est l'acheteur qui paie notre commission. »</li>
              <li>« Entre deux voitures identiques au même prix, l'acheteur choisit celle qui a une garantie, un paiement sécurisé et un contrôle détaillé. Un particulier seul doit donc souvent baisser son prix. »</li>
              <li>« Ce que l'acheteur paie en plus rémunère nos services, pas votre voiture. »</li>
              <li>S'il demande le prix affiché, donnez-le : il figure dans le mandat. Ne dites pas que CarActif est un garage ou le vendeur.</li>
            </ul>
          </details>
        </>
      )}
      {moi && (
        <div className="flex flex-wrap gap-2">
          {etat === "valide" && <Link to={`/add?feu=${f.id}`} className="glass-btn-primary">Créer le mandat</Link>}
          {f.mandat_id && <Link to={`/detail/${f.mandat_id}`} className="glass-btn-secondary">Voir le mandat</Link>}
          {etat !== "utilise" && etat !== "en_attente" && <button type="button" className="glass-btn-secondary" onClick={refaire}>Demander un autre prix</button>}
          {["en_attente", "valide"].includes(f.statut) && <button type="button" disabled={occupe} className="glass-btn-secondary" onClick={annuler}>Annuler</button>}
        </div>
      )}
    </article>
  );
}

function Autonomie({ noms, moi, isGerant, faire, rpc, occupe }) {
  const [agents, setAgents] = useState(null);
  const [auto, setAuto] = useState({});
  const [mandats, setMandats] = useState([]);
  const charger = useCallback(async () => {
    const [a, u, m] = await Promise.all([
      supabase.from("agents").select("id, prenom, nom, role, actif, superviseur_id, simulation").order("prenom"),
      supabase.from("agents_autonomie").select("agent_id, autonome, modifie_le, modifie_par"),
      supabase.from("mandats").select("agent_id, statut").eq("simulation", false),
    ]);
    setAgents((a.data ?? []).filter((x) => x.actif !== false && !x.simulation && ["commercial", "chef_secteur"].includes(x.role) && x.id !== moi.id && (isGerant || x.superviseur_id === moi.id)));
    setAuto(Object.fromEntries((u.data ?? []).map((x) => [x.agent_id, x])));
    setMandats(m.data ?? []);
  }, [isGerant, moi.id]);
  useEffect(() => { charger(); }, [charger]);
  const parAgent = useMemo(() => { const g = {}; mandats.forEach((m) => { (g[m.agent_id] ??= []).push(m); }); return g; }, [mandats]);
  if (!agents) return <p className="glass-muted">Chargement…</p>;
  return (
    <section className="glass-card p-4 sm:p-5">
      <p className="text-sm mb-3">Un commercial autonome crée ses mandats sans attendre de validation. Par défaut, tout le monde passe par le feu vert.</p>
      {agents.length === 0 && <p className="text-sm glass-muted">Aucun commercial à régler.</p>}
      {agents.map((a) => {
        const on = Boolean(auto[a.id]?.autonome);
        const b = bilanMandats(parAgent[a.id] ?? []);
        return (
          <div key={a.id} className="conf-ligne">
            <div>
              <p className="font-medium">{a.prenom} {a.nom}</p>
              <p className="text-sm glass-muted">{b.entres ? `${b.entres} mandats entrés, ${b.vendus} vendus (${b.taux} %), ${b.perdus} retirés ou archivés` : "Aucun mandat pour l'instant"}{auto[a.id] ? `. Réglé par ${noms[auto[a.id].modifie_par] ?? "la direction"} le ${dateFr(auto[a.id].modifie_le)}` : ""}</p>
            </div>
            <div className="conf-choix" role="group" aria-label={`Réglage de ${a.prenom} ${a.nom}`}>
              {[[false, "Feu vert"], [true, "Autonome"]].map(([v, l]) => (
                <button key={l} type="button" disabled={occupe} aria-pressed={on === v} className={on === v ? (v ? "actif-oui" : "actif-so") : ""}
                  onClick={async () => { if (on !== v && await faire(() => rpc("definir_autonomie", { p_agent: a.id, p_autonome: v }), v ? `${a.prenom} est maintenant autonome.` : `${a.prenom} repasse par le feu vert.`)) charger(); }}>{l}</button>
              ))}
            </div>
          </div>
        );
      })}
    </section>
  );
}
