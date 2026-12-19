// Notifications push de la messagerie (Web Push). Sur iPhone, il faut d'abord ajouter le CRM à l'écran d'accueil.
import { supabase } from "@/supabaseClient";

const CLE_PUBLIQUE = "BNgaTsxfb8LPGNdF339EOdtxthJJNaW7aTtqMn3Dn-GiioqyqwKGS6jEQtxe-ihIz3LHM5ddz7KxzpAtCGlTe94";

const octets = (b64) => {
  const p = "=".repeat((4 - (b64.length % 4)) % 4);
  const bin = atob((b64 + p).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
};
const base64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

export const estIphone = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
export const estInstallee = () => window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;

/** "ok" : possible. "installer" : iPhone, ajouter d'abord à l'écran d'accueil. "non" : navigateur incompatible. */
export function disponibilite() {
  const api = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  if (api) return "ok";
  if (estIphone() && !estInstallee()) return "installer";
  return "non";
}

export function enregistrerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  window.addEventListener("load", () => { navigator.serviceWorker.register("/sw.js").catch(() => {}); });
}

async function abonnementActuel() {
  const reg = await navigator.serviceWorker.getRegistration("/") || await navigator.serviceWorker.register("/sw.js");
  await navigator.serviceWorker.ready;
  return { reg, abo: await reg.pushManager.getSubscription() };
}

/** "actif" | "inactif" | "refuse" */
export async function etat() {
  if (disponibilite() !== "ok") return "inactif";
  if (Notification.permission === "denied") return "refuse";
  if (Notification.permission !== "granted") return "inactif";
  try { const { abo } = await abonnementActuel(); return abo ? "actif" : "inactif"; } catch { return "inactif"; }
}

export async function activer() {
  const perm = await Notification.requestPermission();
  if (perm !== "granted") throw new Error(perm === "denied" ? "refuse" : "annule");
  const { reg, abo } = await abonnementActuel();
  const sub = abo || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: octets(CLE_PUBLIQUE) });
  const j = sub.toJSON();
  const { error } = await supabase.rpc("push_enregistrer", {
    p_endpoint: sub.endpoint,
    p_p256dh: j.keys?.p256dh || base64(sub.getKey("p256dh")),
    p_auth: j.keys?.auth || base64(sub.getKey("auth")),
    p_appareil: estIphone() ? "iPhone" : /Android/i.test(navigator.userAgent) ? "Android" : "Ordinateur",
  });
  if (error) throw error;
}

export async function desactiver() {
  const { abo } = await abonnementActuel();
  if (abo) {
    await supabase.rpc("push_retirer", { p_endpoint: abo.endpoint });
    await abo.unsubscribe();
  }
}

/** Envoie une notification de test à cet appareil. Renvoie ce que le serveur répond. */
export async function envoyerTest() {
  const { data, error } = await supabase.functions.invoke("notifier-message", { body: { test: true } });
  if (error) throw error;
  return data;
}
