import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Swal from "sweetalert2";
import { ArrowLeft, Paperclip, Send, Plus, Users, Hash, Pencil, Trash2, X, FileText, Car, Check, CheckCheck } from "lucide-react";
import { useCurrentAgent } from "@/context/CurrentAgentContext";
import {
  fetchListe, fetchNonLus, fetchMessages, fetchMembres, marquerLu, envoyer, televerser, lienFichier,
  modifierMessage, supprimerMessage, fetchMandatPourPartage, ecouter, bip, TAILLE_MAX,
  fetchLectures,
} from "@/lib/messagerie";
import NouvelleConversation, { Avatar, ROLE_LIBELLE } from "@/components/messagerie/NouvelleConversation";

const heure = (iso) => new Date(iso).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
const jourLabel = (iso) => {
  const d = new Date(iso); const auj = new Date();
  const hier = new Date(); hier.setDate(auj.getDate() - 1);
  if (d.toDateString() === auj.toDateString()) return "Aujourd'hui";
  if (d.toDateString() === hier.toDateString()) return "Hier";
  return d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
};
const apercuHeure = (iso) => {
  if (!iso) return "";
  const d = new Date(iso);
  return d.toDateString() === new Date().toDateString()
    ? heure(iso)
    : d.toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit" });
};
const euro = (n) => (n == null ? "" : new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(n));
const taille = (o) => (o > 1048576 ? `${(o / 1048576).toFixed(1)} Mo` : `${Math.max(1, Math.round(o / 1024))} Ko`);

function PieceJointe({ pj, moi }) {
  const [url, setUrl] = useState(null);
  const estImage = (pj.type || "").startsWith("image/");
  useEffect(() => {
    let annule = false;
    if (estImage) lienFichier(pj.path).then((u) => !annule && setUrl(u)).catch(() => {});
    return () => { annule = true; };
  }, [pj.path, estImage]);

  const ouvrir = async () => {
    try { window.open(url || (await lienFichier(pj.path)), "_blank", "noopener"); }
    catch { Swal.fire("Fichier introuvable", "Impossible d'ouvrir ce fichier.", "error"); }
  };

  if (estImage && url) {
    return <button type="button" onClick={ouvrir} className="block mt-1"><img src={url} alt={pj.nom} className="rounded-lg max-h-56 max-w-full object-cover" /></button>;
  }
  return (
    <button type="button" onClick={ouvrir}
      className={`mt-1 flex items-center gap-2 rounded-lg px-3 py-2 text-left text-sm ${moi ? "bg-blue-500/60" : "bg-slate-100"}`}>
      <FileText size={18} />
      <span className="min-w-0">
        <span className="block truncate max-w-[14rem]">{pj.nom}</span>
        <span className="block text-xs opacity-70">{taille(pj.taille)}</span>
      </span>
    </button>
  );
}

function CarteVehicule({ a, moi }) {
  return (
    <Link to={`/detail/${a.id}`} className={`mt-1 flex gap-3 rounded-xl overflow-hidden border ${moi ? "bg-white text-slate-900 border-white/60" : "bg-white border-slate-200"}`}>
      {a.photo_url ? <img src={a.photo_url} alt="" className="w-24 h-20 object-cover" /> : <span className="w-24 h-20 bg-slate-100 flex items-center justify-center"><Car size={26} className="text-slate-400" /></span>}
      <span className="py-2 pr-3 min-w-0">
        <span className="block text-sm font-semibold truncate">{a.marque} {a.modele}</span>
        <span className="block text-xs text-slate-500">{a.annee || ""}{a.prix ? ` · ${euro(a.prix)}` : ""}</span>
        <span className="block text-xs text-blue-600 mt-1">Ouvrir la fiche</span>
      </span>
    </Link>
  );
}

export default function Messagerie() {
  const { agent, isGerant, isAdminRh } = useCurrentAgent();
  const [params, setParams] = useSearchParams();
  const [liste, setListe] = useState([]);
  const [nonLus, setNonLus] = useState({});
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState("");
  const [selId, setSelId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [membres, setMembres] = useState({});
  const [lectures, setLectures] = useState({});
  const [texte, setTexte] = useState("");
  const [fichier, setFichier] = useState(null);
  const [envoi, setEnvoi] = useState(false);
  const [mandat, setMandat] = useState(null);
  const [nouveau, setNouveau] = useState(false);
  const [edition, setEdition] = useState(null);
  const [recherche, setRecherche] = useState("");
  const selRef = useRef(null);
  const bas = useRef(null);
  const timer = useRef(null);
  const fichierInput = useRef(null);
  const messagesRef = useRef([]);
  selRef.current = selId;
  messagesRef.current = messages;

  const chargerListe = useCallback(async () => {
    try {
      const [l, n] = await Promise.all([fetchListe(), fetchNonLus()]);
      setListe(l); setNonLus(n);
    } catch (e) { setErreur(e.message || "Chargement impossible."); }
  }, []);

  useEffect(() => { chargerListe().finally(() => setChargement(false)); }, [chargerListe]);

  // Ouverture directe d'une conversation (clic sur une notification)
  const convParam = params.get("conv");
  useEffect(() => {
    if (!convParam) return;
    setSelId(convParam);
    const n = new URLSearchParams(params); n.delete("conv"); setParams(n, { replace: true });
  }, [convParam]); // eslint-disable-line react-hooks/exhaustive-deps

  // Vehicule a partager (depuis la fiche vehicule)
  const mandatParam = params.get("mandat");
  useEffect(() => {
    if (!mandatParam) return;
    fetchMandatPourPartage(mandatParam).then(setMandat);
  }, [mandatParam]);

  // Ouverture d'une conversation
  useEffect(() => {
    if (!selId) { setMessages([]); setMembres({}); setLectures({}); return; }
    let annule = false;
    (async () => {
      try {
        const [m, mb] = await Promise.all([fetchMessages(selId), fetchMembres(selId)]);
        if (annule) return;
        setMessages(m);
        setMembres(Object.fromEntries(mb.map((x) => [x.id, x])));
        fetchLectures(selId).then((l) => { if (!annule) setLectures(l); }).catch(() => {});
        await marquerLu(selId);
        setNonLus((p) => ({ ...p, [selId]: 0 }));
        window.dispatchEvent(new Event("messagerie:lu"));
      } catch (e) { if (!annule) setErreur(e.message || "Chargement impossible."); }
    })();
    return () => { annule = true; };
  }, [selId]);

  // Temps reel
  useEffect(() => {
    if (!agent?.id) return undefined;
    const stop = ecouter(`msg-page-${agent.id}`, (p) => {
      const msg = p.new;
      if (!msg?.id) return;
      const ouverte = msg.conversation_id === selRef.current;
      if (ouverte) {
        setMessages((prev) => {
          const i = prev.findIndex((x) => x.id === msg.id);
          if (i >= 0) { const c = [...prev]; c[i] = msg; return c; }
          return p.eventType === "INSERT" ? [...prev, msg] : prev;
        });
        if (p.eventType === "INSERT" && msg.auteur_id !== agent.id) {
          marquerLu(msg.conversation_id).then(() => window.dispatchEvent(new Event("messagerie:lu")));
        }
      }
      if (p.eventType === "INSERT" && msg.auteur_id !== agent.id && (!ouverte || document.hidden)) bip();
      clearTimeout(timer.current);
      timer.current = setTimeout(chargerListe, 350);
    });
    return () => { stop(); clearTimeout(timer.current); };
  }, [agent?.id, chargerListe]);

  // Filet de securite : meme si le temps reel ne remonte rien, la conversation ouverte
  // et la liste se rafraichissent toutes seules (toutes les 4 s, et au retour sur l'onglet).
  useEffect(() => {
    if (!agent?.id) return undefined;
    const signature = (l) => l.map((x) => `${x.id}:${x.modifie_at || ""}:${x.supprime_at || ""}`).join("|");
    const rafraichir = async () => {
      if (document.hidden) return;
      chargerListe();
      const id = selRef.current;
      if (!id) return;
      fetchLectures(id).then((l) => { if (selRef.current === id) setLectures((prev) => (JSON.stringify(prev) === JSON.stringify(l) ? prev : l)); }).catch(() => {});
      try {
        const m = await fetchMessages(id);
        if (selRef.current !== id) return;
        const actuel = messagesRef.current;
        if (signature(actuel) === signature(m)) return;
        const dernier = m[m.length - 1];
        const nouveauDeLAutre = dernier && dernier.auteur_id !== agent.id && !actuel.some((x) => x.id === dernier.id);
        setMessages(m);
        if (nouveauDeLAutre) {
          marquerLu(id).then(() => window.dispatchEvent(new Event("messagerie:lu")));
          bip();
        }
      } catch { /* on reessaiera au prochain tour */ }
    };
    const t = setInterval(rafraichir, 4000);
    document.addEventListener("visibilitychange", rafraichir);
    window.addEventListener("focus", rafraichir);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", rafraichir);
      window.removeEventListener("focus", rafraichir);
    };
  }, [agent?.id, chargerListe]);

  // Défilement du fil uniquement (scrollIntoView faisait aussi défiler la page entière sur iPhone)
  const fil = useRef(null);
  useEffect(() => { const el = fil.current; if (el) el.scrollTop = el.scrollHeight; }, [messages, selId]);

  // Clavier iOS : sur mobile, le fil ouvert est épinglé à la zone réellement visible
  // (au-dessus du clavier), la page ne peut plus défiler dessous.
  const [mobile, setMobile] = useState(() => typeof window !== "undefined" && window.matchMedia("(max-width: 767px)").matches);
  const [boite, setBoite] = useState({ top: 0, height: typeof window !== "undefined" ? window.innerHeight : 0 });
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const f = () => setMobile(mq.matches);
    mq.addEventListener("change", f);
    return () => mq.removeEventListener("change", f);
  }, []);
  const plein = mobile && !!selId;
  useEffect(() => {
    if (!plein) return undefined;
    const vv = window.visualViewport;
    const maj = () => setBoite({ top: vv ? vv.offsetTop : 0, height: vv ? vv.height : window.innerHeight });
    maj();
    const prev = { h: document.documentElement.style.overflow, b: document.body.style.overflow };
    document.documentElement.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
    document.documentElement.classList.add("msg-plein");
    if (vv) { vv.addEventListener("resize", maj); vv.addEventListener("scroll", maj); }
    window.addEventListener("scroll", maj);
    return () => {
      if (vv) { vv.removeEventListener("resize", maj); vv.removeEventListener("scroll", maj); }
      window.removeEventListener("scroll", maj);
      document.documentElement.classList.remove("msg-plein");
      document.documentElement.style.overflow = prev.h;
      document.body.style.overflow = prev.b;
    };
  }, [plein]);

  const conv = useMemo(() => liste.find((c) => c.id === selId) || null, [liste, selId]);
  const listeFiltree = useMemo(() => {
    const q = recherche.trim().toLowerCase();
    return q ? liste.filter((c) => (c.titre || "").toLowerCase().includes(q)) : liste;
  }, [liste, recherche]);

  const envoyerMessage = async () => {
    if (!selId || envoi || !agent?.id) return;
    if (!texte.trim() && !fichier && !mandat) return;
    setEnvoi(true); setErreur("");
    try {
      const pj = fichier ? await televerser(selId, fichier) : null;
      const m = await envoyer({ conversationId: selId, auteurId: agent.id, contenu: texte, pieceJointe: pj, mandat });
      setMessages((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev, m]));
      setTexte(""); setFichier(null);
      if (mandat) { setMandat(null); const n = new URLSearchParams(params); n.delete("mandat"); setParams(n, { replace: true }); }
      chargerListe();
    } catch (e) { setErreur(e.message || "Envoi impossible."); }
    finally { setEnvoi(false); }
  };

  const choisirFichier = (e) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    if (f.size > TAILLE_MAX) { setErreur("Fichier trop lourd (10 Mo maximum)."); return; }
    setErreur(""); setFichier(f);
  };

  const validerEdition = async () => {
    if (!edition?.texte.trim()) return;
    try { await modifierMessage(edition.id, edition.texte); setEdition(null); }
    catch (e) { setErreur(e.message || "Modification impossible."); }
  };

  const retirer = async (m) => {
    const r = await Swal.fire({ title: "Supprimer ce message ?", text: "Il sera retiré pour tout le monde.", icon: "warning", showCancelButton: true, confirmButtonText: "Supprimer", cancelButtonText: "Annuler" });
    if (!r.isConfirmed) return;
    try { await supprimerMessage(m.id); } catch (e) { setErreur(e.message || "Suppression impossible."); }
  };

  const nomAuteur = (id) => { const m = membres[id]; return m ? `${m.prenom} ${m.nom}` : "Ancien membre"; };
  const estGroupe = conv && conv.type !== "direct";

  const ouverte = (id) => { setNouveau(false); setSelId(id); chargerListe(); };

  return (
    <div>
      <div className="messagerie-boite max-w-6xl mx-auto overflow-hidden grid grid-cols-[minmax(0,1fr)] md:grid-cols-[320px_minmax(0,1fr)] h-[calc(100dvh-6.5rem)] md:h-[calc(100svh-7.5rem)]"
        style={plein ? { position: "fixed", left: 0, right: 0, top: boite.top, height: boite.height, zIndex: 60, maxWidth: "none", borderRadius: 0, border: 0, margin: 0, background: "var(--page-bg, #0d1230)" } : undefined}>

        {/* Liste */}
        <section className={`${selId ? "hidden md:flex" : "flex"} flex-col min-h-0 min-w-0 border-r border-slate-200/70`}>
          <header className="flex items-center justify-between px-4 py-3 border-b border-slate-200/70">
            <h1 className="text-lg font-semibold text-slate-900 truncate">Messagerie</h1>
            <button type="button" onClick={() => setNouveau(true)} className="flex shrink-0 items-center gap-1 rounded-lg bg-blue-600 text-white text-sm px-3 py-1.5">
              <Plus size={16} /> Nouveau
            </button>
          </header>
          <div className="p-2">
            <input value={recherche} onChange={(e) => setRecherche(e.target.value)} placeholder="Rechercher une conversation" className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" />
          </div>
          <ul className="flex-1 overflow-y-auto">
            {chargement && <li className="p-4 text-sm text-slate-500">Chargement…</li>}
            {!chargement && listeFiltree.length === 0 && <li className="p-4 text-sm text-slate-500">Aucune conversation. Cliquez sur « Nouveau » pour écrire à quelqu'un.</li>}
            {listeFiltree.map((c) => {
              const nb = nonLus[c.id] || 0;
              return (
                <li key={c.id}>
                  <button type="button" onClick={() => setSelId(c.id)} className={`w-full flex items-center gap-3 px-3 py-3 text-left hover:bg-white/70 ${selId === c.id ? "bg-white/80" : ""}`}>
                    {c.type === "direct"
                      ? <Avatar nom={c.titre} photo={c.interlocuteur?.photo_url} />
                      : <span className="h-10 w-10 min-w-10 rounded-full bg-slate-200 text-slate-600 flex items-center justify-center">{c.type === "canal" ? <Hash size={18} /> : <Users size={18} />}</span>}
                    <span className="flex-1 min-w-0">
                      <span className="flex items-center justify-between gap-2">
                        <span className={`truncate text-sm ${nb ? "font-bold text-slate-900" : "font-medium text-slate-800"}`}>{c.titre}</span>
                        <span className="text-xs text-slate-400 shrink-0">{apercuHeure(c.dernier?.created_at)}</span>
                      </span>
                      <span className="flex items-center justify-between gap-2">
                        <span className={`truncate text-xs ${nb ? "text-slate-800" : "text-slate-500"}`}>
                          {c.dernier ? `${c.dernier.auteur_id === agent?.id ? "Vous : " : ""}${c.dernier.contenu}` : "Aucun message"}
                        </span>
                        {nb > 0 && <span className="shrink-0 min-w-5 h-5 px-1.5 rounded-full bg-blue-600 text-white text-xs font-semibold flex items-center justify-center">{nb > 99 ? "99+" : nb}</span>}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        {/* Fil */}
        <section className={`${selId ? "flex" : "hidden md:flex"} flex-col min-h-0 min-w-0`}>
          {!conv ? (
            <div className="flex-1 flex items-center justify-center text-slate-500 text-sm p-6 text-center">
              {mandat ? "Choisissez une conversation pour partager le véhicule." : "Sélectionnez une conversation."}
            </div>
          ) : (
            <>
              <header className="flex items-center gap-3 px-3 py-3 border-b border-slate-200/70 bg-white" style={{ paddingTop: plein ? "max(0.75rem, env(safe-area-inset-top))" : undefined }}>
                <button type="button" onClick={() => setSelId(null)} className="md:hidden p-1 rounded hover:bg-slate-100" aria-label="Retour"><ArrowLeft size={20} /></button>
                {conv.type === "direct"
                  ? <Avatar nom={conv.titre} photo={conv.interlocuteur?.photo_url} />
                  : <span className="h-10 w-10 min-w-10 rounded-full bg-slate-200 text-slate-600 flex items-center justify-center">{conv.type === "canal" ? <Hash size={18} /> : <Users size={18} />}</span>}
                <div className="min-w-0">
                  <p className="font-semibold text-slate-900 truncate">{conv.titre}</p>
                  <p className="text-xs text-slate-500 truncate">
                    {conv.type === "direct" ? (ROLE_LIBELLE[conv.interlocuteur?.role] || "") : `${conv.nb_membres} membres`}
                  </p>
                </div>
              </header>

              <div ref={fil} className="flex-1 overflow-y-auto overscroll-contain px-3 py-4 space-y-1 bg-slate-50/60">
                {messages.length === 0 && <p className="text-center text-sm text-slate-500 py-6">Aucun message. Écrivez le premier.</p>}
                {messages.map((m, i) => {
                  const moi = m.auteur_id === agent?.id;
                  const prev = messages[i - 1];
                  const nouveauJour = !prev || new Date(prev.created_at).toDateString() !== new Date(m.created_at).toDateString();
                  const memeAuteur = prev && prev.auteur_id === m.auteur_id && !nouveauJour;
                  const supprime = !!m.supprime_at;
                  return (
                    <div key={m.id}>
                      {nouveauJour && <p className="text-center text-xs text-slate-400 my-3 capitalize">{jourLabel(m.created_at)}</p>}
                      <div className={`group flex ${moi ? "justify-end" : "justify-start"} ${memeAuteur ? "mt-0.5" : "mt-2"}`}>
                        <div className={`max-w-[85%] md:max-w-[70%] rounded-2xl px-3 py-2 text-sm shadow-sm ${moi ? "bg-blue-600 text-white rounded-br-md" : "bg-white text-slate-900 rounded-bl-md"} ${supprime ? "italic opacity-70" : ""}`}>
                          {!moi && estGroupe && !memeAuteur && <p className="text-xs font-semibold text-blue-700 mb-0.5">{nomAuteur(m.auteur_id)}</p>}
                          {supprime ? "Message supprimé" : (
                            edition?.id === m.id ? (
                              <div className="space-y-2 text-slate-900">
                                <textarea value={edition.texte} onChange={(e) => setEdition({ ...edition, texte: e.target.value })} rows={2} className="w-full rounded border border-slate-300 p-1 text-sm" />
                                <div className="flex gap-2 justify-end">
                                  <button type="button" onClick={() => setEdition(null)} className="text-xs px-2 py-1 rounded bg-slate-100">Annuler</button>
                                  <button type="button" onClick={validerEdition} className="text-xs px-2 py-1 rounded bg-blue-600 text-white">Enregistrer</button>
                                </div>
                              </div>
                            ) : (
                              <>
                                {m.contenu && <p className="whitespace-pre-wrap break-words">{m.contenu}</p>}
                                {m.piece_jointe && <PieceJointe pj={m.piece_jointe} moi={moi} />}
                                {m.mandat_apercu && <CarteVehicule a={m.mandat_apercu} moi={moi} />}
                              </>
                            )
                          )}
                          <p className={`text-[11px] mt-1 flex items-center gap-2 justify-end ${moi ? "text-blue-100" : "text-slate-400"}`}>
                            {m.modifie_at && !supprime && <span>modifié</span>}
                            <span>{heure(m.created_at)}</span>
                            {moi && !supprime && (() => {
                              const autres = Object.keys(membres).filter((id) => id !== agent?.id);
                              const nbLus = autres.filter((id) => lectures[id] && new Date(lectures[id]) >= new Date(m.created_at)).length;
                              const tous = autres.length > 0 && nbLus === autres.length;
                              return tous
                                ? <span className="coche-lu" title="Lu"><CheckCheck size={17} strokeWidth={2.6} /></span>
                                : <span className="coche-envoye" title={estGroupe && nbLus > 0 ? `Lu par ${nbLus} sur ${autres.length}` : "Envoyé"}><Check size={15} strokeWidth={2.6} /></span>;
                            })()}
                            {moi && !supprime && edition?.id !== m.id && (
                              <span className="hidden group-hover:flex gap-1.5">
                                {m.contenu && <button type="button" onClick={() => setEdition({ id: m.id, texte: m.contenu })} aria-label="Modifier"><Pencil size={12} /></button>}
                                <button type="button" onClick={() => retirer(m)} aria-label="Supprimer"><Trash2 size={12} /></button>
                              </span>
                            )}
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })}
                <div ref={bas} />
              </div>

              <footer className="border-t border-slate-200/70 p-2 bg-white space-y-2" style={{ paddingBottom: "max(0.5rem, env(safe-area-inset-bottom))" }}>
                {mandat && (
                  <div className="flex items-center gap-2 rounded-lg bg-blue-50 border border-blue-200 px-3 py-2 text-sm">
                    <Car size={16} className="text-blue-600" />
                    <span className="flex-1 min-w-0 truncate">Véhicule partagé : {mandat.marque} {mandat.modele} {mandat.annee || ""}</span>
                    <button type="button" aria-label="Retirer le véhicule" onClick={() => { setMandat(null); const n = new URLSearchParams(params); n.delete("mandat"); setParams(n, { replace: true }); }}><X size={16} /></button>
                  </div>
                )}
                {fichier && (
                  <div className="flex items-center gap-2 rounded-lg bg-slate-100 px-3 py-2 text-sm">
                    <Paperclip size={16} />
                    <span className="flex-1 min-w-0 truncate">{fichier.name} ({taille(fichier.size)})</span>
                    <button type="button" aria-label="Retirer le fichier" onClick={() => setFichier(null)}><X size={16} /></button>
                  </div>
                )}
                {erreur && <p className="text-sm text-red-600 px-1">{erreur}</p>}
                <div className="flex items-end gap-2">
                  <input ref={fichierInput} type="file" className="hidden" onChange={choisirFichier}
                    accept="image/jpeg,image/png,image/webp,image/heic,application/pdf,.doc,.docx,.xls,.xlsx" />
                  <button type="button" onClick={() => fichierInput.current?.click()} aria-label="Joindre un fichier" className="p-2 rounded-lg hover:bg-slate-100 text-slate-600"><Paperclip size={20} /></button>
                  <textarea value={texte} onChange={(e) => setTexte(e.target.value)} rows={1} maxLength={5000} placeholder="Écrire un message"
                    onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); envoyerMessage(); } }}
                    className="flex-1 resize-none rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm max-h-32" />
                  <button type="button" onClick={envoyerMessage} disabled={envoi || (!texte.trim() && !fichier && !mandat)} aria-label="Envoyer"
                    className="p-2.5 rounded-xl bg-blue-600 text-white disabled:opacity-50"><Send size={18} /></button>
                </div>
              </footer>
            </>
          )}
        </section>
      </div>

      {erreur && !conv && <p className="max-w-6xl mx-auto mt-2 text-sm text-red-600">{erreur}</p>}
      {nouveau && <NouvelleConversation peutGroupe={isGerant || isAdminRh} onClose={() => setNouveau(false)} onOuvert={ouverte} />}
    </div>
  );
}
