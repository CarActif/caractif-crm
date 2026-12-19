// Petite clé à molette : choix du thème d'affichage (7 propositions).
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Settings, Check, X, Camera, Trash2, Bell, BellOff } from "lucide-react";
import { supabase } from "@/supabaseClient";
import { disponibilite, etat as etatNotif, activer as activerNotif, desactiver as desactiverNotif, envoyerTest } from "@/lib/notifications";
import { THEMES, choisirTheme, useTheme } from "@/lib/theme";
import { useCurrentAgent } from "@/context/CurrentAgentContext";

export default function ThemePicker({ className = "rail-toggle", label = "Réglages d'affichage" }) {
  const [ouvert, setOuvert] = useState(false);
  const { id } = useTheme();
  const { agent, majPhoto } = useCurrentAgent();
  const [msg, setMsg] = useState(null);
  const [envoi, setEnvoi] = useState(false);
  const fichier = useRef(null);
  const [notif, setNotif] = useState("inactif");
  const [notifMsg, setNotifMsg] = useState("");
  const dispo = disponibilite();
  useEffect(() => { if (ouvert) etatNotif().then(setNotif); }, [ouvert]);
  const tester = async () => {
    setNotifMsg("Envoi du test…");
    try {
      const r = await envoyerTest();
      setNotifMsg(r?.envoyes > 0 ? "Test envoyé : une notification doit arriver dans quelques secondes." : r?.appareils === 0 ? "Aucun appareil enregistré. Désactive puis réactive les notifications." : `Le serveur n'a pas pu envoyer : ${(r?.erreurs || []).join(" / ") || "erreur inconnue"}`);
    } catch { setNotifMsg("Le test a échoué. Réessaie."); }
  };
  const basculerNotif = async () => {
    setNotifMsg("");
    try {
      if (notif === "actif") { await desactiverNotif(); setNotif("inactif"); setNotifMsg("Notifications désactivées sur cet appareil."); }
      else { await activerNotif(); setNotif("actif"); setNotifMsg("Notifications activées sur cet appareil."); }
    } catch (e) {
      setNotif(await etatNotif());
      setNotifMsg(e?.message === "refuse" ? "Notifications refusées. Autorise-les dans les réglages de l'appareil." : e?.message === "annule" ? "" : "Impossible d'activer les notifications. Réessaie.");
    }
  };

  // Réduit l'image (côté le plus long 600 px) pour qu'elle reste légère
  const reduire = (file) => new Promise((ok, ko) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, 600 / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      c.toBlob((b) => (b ? ok(b) : ko(new Error("Image illisible"))), "image/jpeg", 0.88);
    };
    img.onerror = () => { URL.revokeObjectURL(url); ko(new Error("Image illisible")); };
    img.src = url;
  });

  const choisirPhoto = async (e) => {
    const f = e.target.files?.[0]; e.target.value = "";
    if (!f || !agent?.id) return;
    if (!f.type.startsWith("image/")) return setMsg({ ok: false, t: "Choisis une image (JPG, PNG…)" });
    if (f.size > 15 * 1024 * 1024) return setMsg({ ok: false, t: "Image trop lourde (15 Mo max)" });
    setEnvoi(true); setMsg(null);
    try {
      const blob = await reduire(f);
      const chemin = `${agent.id}/${Date.now()}.jpg`;
      const { error } = await supabase.storage.from("photo-profil").upload(chemin, blob, { contentType: "image/jpeg" });
      if (error) throw error;
      const { data } = supabase.storage.from("photo-profil").getPublicUrl(chemin);
      const { error: e2 } = await supabase.from("agents").update({ photo_url: data.publicUrl }).eq("id", agent.id);
      if (e2) throw e2;
      majPhoto(data.publicUrl);
      setMsg({ ok: true, t: "Photo mise à jour" });
    } catch (err) { setMsg({ ok: false, t: "Impossible de changer la photo. Réessaie." }); }
    setEnvoi(false);
  };

  const retirerPhoto = async () => {
    if (!agent?.id) return;
    setEnvoi(true); setMsg(null);
    const { error } = await supabase.from("agents").update({ photo_url: null }).eq("id", agent.id);
    if (error) setMsg({ ok: false, t: "Impossible de retirer la photo. Réessaie." });
    else { majPhoto(null); setMsg({ ok: true, t: "Photo retirée" }); }
    setEnvoi(false);
  };

  useEffect(() => {
    if (!ouvert) return undefined;
    const fermer = (e) => { if (e.key === "Escape") setOuvert(false); };
    window.addEventListener("keydown", fermer);
    return () => window.removeEventListener("keydown", fermer);
  }, [ouvert]);

  return (
    <>
      <button type="button" onClick={() => setOuvert(true)} className={className} aria-label={label} title={label}>
        <Settings className="h-4 w-4" />
      </button>
      {createPortal(
        <AnimatePresence>
          {ouvert && (
            <motion.div className="theme-fond" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} onClick={() => setOuvert(false)}>
              <motion.div
                role="dialog" aria-modal="true" aria-label="Réglages d'affichage"
                className="theme-boite"
                initial={{ opacity: 0, y: 24, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 24, scale: 0.97 }}
                transition={{ type: "spring", stiffness: 380, damping: 34 }}
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <h2 className="theme-titre">Réglages</h2>
                    <p className="theme-sous">Ta photo de profil et le thème de ton CRM (il ne change que ton affichage).</p>
                  </div>
                  <button type="button" onClick={() => setOuvert(false)} className="theme-fermer" aria-label="Fermer"><X className="h-4 w-4" /></button>
                </div>
                {agent && (
                  <div className="theme-photo">
                    {agent.photo_url
                      ? <img src={agent.photo_url} alt="" className="theme-photo-img" />
                      : <span className="theme-photo-img theme-photo-vide">{(agent.prenom || "?").slice(0, 1)}{(agent.nom || "").slice(0, 1)}</span>}
                    <div className="theme-photo-txt">
                      <p className="theme-photo-titre">Photo de profil</p>
                      <div className="flex flex-wrap gap-2 mt-1.5">
                        <button type="button" disabled={envoi} onClick={() => fichier.current?.click()} className="theme-photo-btn"><Camera className="h-3.5 w-3.5" />{agent.photo_url ? "Changer" : "Ajouter"}</button>
                        {agent.photo_url && <button type="button" disabled={envoi} onClick={retirerPhoto} className="theme-photo-btn"><Trash2 className="h-3.5 w-3.5" />Supprimer</button>}
                      </div>
                      {msg && <p className={`text-xs mt-1.5 ${msg.ok ? "theme-photo-ok" : "theme-photo-ko"}`} role="status">{msg.t}</p>}
                    </div>
                    <input ref={fichier} type="file" accept="image/*" className="hidden" onChange={choisirPhoto} />
                  </div>
                )}
                <div className="theme-photo">
                  <span className="theme-photo-img theme-photo-vide">{notif === "actif" ? <Bell className="h-6 w-6" /> : <BellOff className="h-6 w-6" />}</span>
                  <div className="theme-photo-txt">
                    <p className="theme-photo-titre">Notifications de messagerie</p>
                    {dispo === "ok" && (
                      <>
                        <p className="text-xs theme-sous">{notif === "actif" ? "Activées sur cet appareil." : "Reçois une alerte à chaque nouveau message, même CRM fermé."}</p>
                        <div className="flex flex-wrap gap-2 mt-1.5">
                          <button type="button" onClick={basculerNotif} className="theme-photo-btn">{notif === "actif" ? <><BellOff className="h-3.5 w-3.5" />Désactiver</> : <><Bell className="h-3.5 w-3.5" />Activer</>}</button>
                          {notif === "actif" && <button type="button" onClick={tester} className="theme-photo-btn"><Bell className="h-3.5 w-3.5" />Envoyer un test</button>}
                        </div>
                      </>
                    )}
                    {dispo === "installer" && <p className="text-xs theme-sous">Sur iPhone : ouvre ce site dans Safari, touche Partager puis « Sur l'écran d'accueil ». Ouvre ensuite CarActif depuis l'icône, et reviens ici pour activer.</p>}
                    {dispo === "non" && <p className="text-xs theme-sous">Ce navigateur ne gère pas les notifications.</p>}
                    {notifMsg && <p className="text-xs mt-1.5 theme-sous" role="status">{notifMsg}</p>}
                  </div>
                </div>
                <div className="theme-grille">
                  {THEMES.map((t) => (
                    <button key={t.id} type="button" onClick={() => choisirTheme(t.id, agent?.id)} className={`theme-carte ${id === t.id ? "theme-carte-actif" : ""}`} aria-pressed={id === t.id}>
                      <span className="theme-apercu" style={{ background: t.apercu }}>
                        {id === t.id && <span className="theme-coche"><Check className="h-3.5 w-3.5" /></span>}
                      </span>
                      <span className="theme-nom">{t.nom}</span>
                      <span className="theme-desc">{t.desc}</span>
                    </button>
                  ))}
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body
      )}
    </>
  );
}
