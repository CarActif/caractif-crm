import { supabase } from "../supabaseClient";
import { removeBackground } from "./photoroom";

export const MANDAT_PHOTOS_BUCKET = "mandat-photos";


const COTE_MAX = 1920;
const QUALITE = 0.82;

/**
 * Réduit le poids d'une photo avant l'envoi : côté le plus long limité à 1920 px, recompression.
 * Une photo de 5 à 8 Mo passe à environ 300 à 600 Ko. En cas de souci (format non lu par le navigateur,
 * par exemple HEIC), le fichier d'origine est envoyé tel quel.
 */
async function compresserPhoto(file) {
  if (!file || !file.type || !file.type.startsWith("image/")) return file;
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
    const ratio = Math.min(1, COTE_MAX / Math.max(bmp.width, bmp.height));
    const w = Math.round(bmp.width * ratio);
    const h = Math.round(bmp.height * ratio);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    const transparente = file.type === "image/png" || file.type === "image/webp";
    if (!transparente) { ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, w, h); }
    ctx.drawImage(bmp, 0, 0, w, h);
    bmp.close?.();
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, transparente ? "image/webp" : "image/jpeg", QUALITE));
    if (!blob || (blob.size >= file.size && ratio === 1)) return file;
    const ext = blob.type === "image/webp" ? "webp" : blob.type === "image/png" ? "png" : "jpg";
    const base = file.name.replace(/\.[^/.]+$/, "") || "photo";
    return new File([blob], `${base}.${ext}`, { type: blob.type });
  } catch {
    return file;
  }
}

/**
 * @param {File} file
 * @param {{ removeBackground?: boolean }} options
 * @returns {Promise<string|null>}
 */
export async function uploadMandatPhoto(file, { removeBackground: shouldRemoveBg = false } = {}) {
  let fileToUpload = file;

  if (shouldRemoveBg) {
    const blob = await removeBackground(file);
    const baseName = file.name.replace(/\.[^/.]+$/, "") || "photo";
    const isJpeg = blob.type === "image/jpeg" || blob.type === "image/jpg";
    const ext = isJpeg ? "jpg" : "png";
    fileToUpload = new File([blob], `${baseName}-nobg.${ext}`, {
      type: blob.type || (isJpeg ? "image/jpeg" : "image/png"),
    });
  }

  fileToUpload = await compresserPhoto(fileToUpload);

  const fileName = `${Date.now()}-${Math.random().toString(36).slice(2)}-${fileToUpload.name}`;
  const path = `mandats/${fileName}`;

  const { error: uploadError } = await supabase.storage
    .from(MANDAT_PHOTOS_BUCKET)
    .upload(path, fileToUpload);

  if (uploadError) {
    console.error("Erreur d'upload Supabase:", uploadError);
    return null;
  }

  const { data } = supabase.storage.from(MANDAT_PHOTOS_BUCKET).getPublicUrl(path);
  return data.publicUrl;
}

/**
 * @param {{ file: File, removeBackground: boolean }[]} pendingPhotos
 * @returns {Promise<string[]>}
 */
export async function uploadMandatPhotos(pendingPhotos) {
  const urls = [];
  for (const item of pendingPhotos) {
    const url = await uploadMandatPhoto(item.file, {
      removeBackground: item.removeBackground,
    });
    if (url) urls.push(url);
  }
  return urls;
}
