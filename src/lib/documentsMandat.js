import { supabase } from "@/supabaseClient";

const COTE_MAX = 2200;

/** Réduit une photo de téléphone pour économiser le stockage. Le document reste lisible. */
async function alleger(fichier) {
  if (!/^image\/(jpeg|png|webp|heic|heif)$/i.test(fichier.type) || fichier.size < 700 * 1024) return fichier;
  try {
    const img = await createImageBitmap(fichier, { imageOrientation: "from-image" });
    const k = Math.min(1, COTE_MAX / Math.max(img.width, img.height));
    const c = document.createElement("canvas");
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(img, 0, 0, c.width, c.height);
    const blob = await new Promise((ok) => c.toBlob(ok, "image/jpeg", 0.85));
    if (!blob || blob.size >= fichier.size) return fichier;
    return new File([blob], fichier.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
  } catch { return fichier; }
}

export async function listerDocuments(mandatId) {
  const { data, error } = await supabase.from("archive_documents").select("*").eq("mandat_id", mandatId).order("created_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function ajouterDocuments(mandatId, type, fichiers) {
  for (const brut of fichiers) {
    const f = await alleger(brut);
    const path = `${mandatId}/${Date.now()}_${Math.random().toString(36).slice(2, 7)}_${f.name.replace(/[^\w.-]+/g, "_")}`;
    const up = await supabase.storage.from("archives").upload(path, f, { contentType: f.type || undefined });
    if (up.error) throw up.error;
    const { error } = await supabase.from("archive_documents").insert({ mandat_id: mandatId, type, nom: f.name, path, taille: f.size, mime: f.type });
    if (error) throw error;
  }
}

/** Ouvre un document dans un onglet. L'onglet est créé tout de suite, sinon Safari le bloque. */
export async function ouvrirDocument(obtenirUrl) {
  const onglet = window.open("", "_blank");
  try {
    const url = await obtenirUrl();
    if (onglet) { onglet.opener = null; onglet.location.href = url; } else window.location.href = url;
  } catch (e) { onglet?.close(); throw e; }
}

export async function lienDocument(path) {
  const { data, error } = await supabase.storage.from("archives").createSignedUrl(path, 300);
  if (error) throw error;
  return data.signedUrl;
}

export async function lienMandatSigne(signatureId) {
  const { data, error } = await supabase.functions.invoke("mandat-signature", { body: { action: "telecharger", signature_id: signatureId } });
  if (error || !data?.url) throw new Error(error?.message ?? "Téléchargement impossible");
  return data.url;
}
