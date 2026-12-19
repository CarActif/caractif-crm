// Messagerie interne : toute la logique d'accès aux données.
// Les droits (qui voit quoi, qui peut écrire à qui) sont appliqués par la base (RLS + fonctions msg_*).
import { supabase } from "@/supabaseClient";

export const BUCKET = "messagerie";
export const TAILLE_MAX = 10 * 1024 * 1024;

export async function fetchListe() {
  const { data, error } = await supabase.rpc("msg_liste");
  if (error) throw error;
  return data || [];
}

export async function fetchNonLus() {
  const { data, error } = await supabase.rpc("msg_non_lus");
  if (error) throw error;
  const map = {};
  (data || []).forEach((r) => { map[r.conversation_id] = Number(r.nb); });
  return map;
}

export async function fetchMessages(conversationId, limit = 200) {
  const { data, error } = await supabase
    .from("msg_messages")
    .select("id, conversation_id, auteur_id, contenu, piece_jointe, mandat_id, mandat_apercu, created_at, modifie_at, supprime_at")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data || []).reverse();
}

export async function fetchMembres(conversationId) {
  const { data, error } = await supabase.rpc("msg_membres", { conv: conversationId });
  if (error) throw error;
  return data || [];
}

/** Pour chaque participant : à quelle heure il a lu la conversation (sert aux coches « lu »). */
export async function fetchLectures(conversationId) {
  const { data, error } = await supabase.from("msg_participants").select("agent_id, dernier_lu_at").eq("conversation_id", conversationId);
  if (error) throw error;
  return Object.fromEntries((data || []).map((x) => [x.agent_id, x.dernier_lu_at]));
}

export async function fetchContacts() {
  const { data, error } = await supabase.rpc("msg_contacts");
  if (error) throw error;
  return data || [];
}

export async function ouvrirDirect(agentId) {
  const { data, error } = await supabase.rpc("msg_ouvrir_direct", { autre: agentId });
  if (error) throw error;
  return data;
}

export async function creerGroupe(titre, membres) {
  const { data, error } = await supabase.rpc("msg_creer_groupe", { p_titre: titre, p_membres: membres });
  if (error) throw error;
  return data;
}

export async function marquerLu(conversationId) {
  await supabase.rpc("msg_marquer_lu", { conv: conversationId });
}

function nomSur(nom) {
  return (nom || "fichier").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-zA-Z0-9._-]+/g, "_").slice(-80);
}

export async function televerser(conversationId, fichier) {
  if (fichier.size > TAILLE_MAX) throw new Error("Fichier trop lourd (10 Mo maximum).");
  const path = `${conversationId}/${Date.now()}_${nomSur(fichier.name)}`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, fichier, { contentType: fichier.type || undefined });
  if (error) throw new Error(error.message || "Envoi du fichier impossible.");
  return { path, nom: fichier.name, type: fichier.type || "", taille: fichier.size };
}

export async function lienFichier(path) {
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, 3600);
  if (error) throw error;
  return data.signedUrl;
}

export async function envoyer({ conversationId, auteurId, contenu, pieceJointe = null, mandat = null }) {
  const ligne = {
    conversation_id: conversationId,
    auteur_id: auteurId,
    contenu: (contenu || "").trim(),
    piece_jointe: pieceJointe,
    mandat_id: mandat?.id || null,
    mandat_apercu: mandat
      ? { id: mandat.id, titre: mandat.titre, marque: mandat.marque, modele: mandat.modele, annee: mandat.annee, prix: mandat.prix_affiche, photo_url: mandat.photo_url }
      : null,
  };
  const { data, error } = await supabase.from("msg_messages").insert(ligne).select().single();
  if (error) throw error;
  return data;
}

export async function modifierMessage(id, contenu) {
  const { error } = await supabase.from("msg_messages").update({ contenu: contenu.trim(), modifie_at: new Date().toISOString() }).eq("id", id);
  if (error) throw error;
}

export async function supprimerMessage(id) {
  const { error } = await supabase
    .from("msg_messages")
    .update({ contenu: "", piece_jointe: null, mandat_apercu: null, mandat_id: null, supprime_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw error;
}

export async function fetchMandatPourPartage(id) {
  const { data } = await supabase
    .from("mandats")
    .select("id, titre, marque, modele, annee, prix_affiche, photo_url")
    .eq("id", id)
    .maybeSingle();
  return data || null;
}

/** Ecoute les nouveaux messages / modifications (le filtrage par droits est fait par la base). */
export function ecouter(nom, surChangement) {
  const canal = supabase
    .channel(nom)
    .on("postgres_changes", { event: "*", schema: "public", table: "msg_messages" }, surChangement)
    .subscribe((statut) => {
      if (statut === "CHANNEL_ERROR" || statut === "TIMED_OUT") console.warn("[messagerie] temps réel indisponible :", statut);
    });
  return () => { supabase.removeChannel(canal); };
}

export function bip() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "sine"; o.frequency.value = 880;
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.06, ctx.currentTime + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.25);
    o.connect(g); g.connect(ctx.destination);
    o.start(); o.stop(ctx.currentTime + 0.26);
    setTimeout(() => ctx.close(), 400);
  } catch { /* le son est un confort, jamais bloquant */ }
}
