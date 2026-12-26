import { getCommissionRecommandeeTtc } from "./commission";

/** Net vendeur maximum pour rester au prix du marché une fois la commission ajoutée. */
export function netConseille(valeurMarche: number | null | undefined): number | null {
  const v = Number(valeurMarche) || 0;
  if (v <= 1490) return null;
  let net = v - 1490;
  for (let i = 0; i < 6; i += 1) net = v - getCommissionRecommandeeTtc(net);
  while (net > 0 && net + getCommissionRecommandeeTtc(net) > v) net -= 10;
  return net > 0 ? Math.floor(net / 10) * 10 : null;
}

export type Position = { prixAffiche: number; commission: number; ecart: number | null; ecartPct: number | null; niveau: "bon" | "limite" | "cher" | "inconnu" };

/** Prix affiché (net + commission) comparé à la valeur de marché. seuilPct : au-delà, trop cher. */
export function positionPrix(net: number, valeurMarche: number | null | undefined, seuilPct = 5): Position {
  const n = Number(net) || 0;
  const commission = n > 0 ? getCommissionRecommandeeTtc(n) : 0;
  const prixAffiche = n + commission;
  const v = Number(valeurMarche) || 0;
  if (!n || !v) return { prixAffiche, commission, ecart: null, ecartPct: null, niveau: "inconnu" };
  const ecart = prixAffiche - v;
  const ecartPct = Math.round((ecart / v) * 1000) / 10;
  return { prixAffiche, commission, ecart, ecartPct, niveau: ecart <= 0 ? "bon" : ecartPct <= seuilPct ? "limite" : "cher" };
}

export type FeuVert = { statut: string; expire_le?: string | null };
/** Statut affiché : un feu vert valide mais dépassé devient « expiré ». */
export function etatFeu(f: FeuVert, maintenant = new Date()): string {
  return f.statut === "valide" && f.expire_le && new Date(f.expire_le) < maintenant ? "expire" : f.statut;
}

const VENDUS = ["Vendu", "Livré / garantie activée"];
const PERDUS = ["Retiré", "Archivé"];
/** Aide à décider de l'autonomie : part des mandats entrés qui se vendent. */
export function bilanMandats(mandats: { statut?: string | null }[]) {
  const entres = mandats.length;
  const vendus = mandats.filter((m) => VENDUS.includes(m.statut ?? "")).length;
  const perdus = mandats.filter((m) => PERDUS.includes(m.statut ?? "")).length;
  return { entres, vendus, perdus, enCours: entres - vendus - perdus, taux: entres ? Math.round((vendus / entres) * 100) : null };
}
