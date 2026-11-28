import { uploadMandatPhoto } from "./uploadMandatPhotos";

export const FACES = [
  { id: "gauche", label: "Côté gauche" },
  { id: "droite", label: "Côté droit" },
  { id: "avant", label: "Avant" },
  { id: "arriere", label: "Arrière" },
];

/** Normalise la valeur lue en base (ancien format tableau ou vide) vers { face: { actif, note, photos } }. */
export function normaliserDefauts(raw) {
  const src = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const out = {};
  for (const f of FACES) {
    const d = src[f.id] || {};
    out[f.id] = { actif: !!d.actif, note: d.note || "", photos: Array.isArray(d.photos) ? d.photos : [] };
  }
  return out;
}

/** Envoie les photos en attente puis renvoie l'objet prêt à enregistrer (sans File ni aperçu). */
export async function preparerDefauts(defauts) {
  const d = normaliserDefauts(defauts);
  const out = {};
  for (const f of FACES) {
    const photos = [];
    for (const p of d[f.id].photos) {
      if (p.file) {
        const url = await uploadMandatPhoto(p.file);
        if (!url) throw new Error("L'envoi d'une photo de défaut a échoué.");
        photos.push({ url, note: p.note || "" });
      } else if (p.url) {
        photos.push({ url: p.url, note: p.note || "" });
      }
    }
    out[f.id] = { actif: d[f.id].actif, note: d[f.id].note || "", photos: d[f.id].actif ? photos : [] };
  }
  return out;
}
