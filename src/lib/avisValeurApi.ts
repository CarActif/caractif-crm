import { supabase } from '../supabaseClient';
import type { Fiche, Comparable, Point } from './avisValeur';

async function messageErreur(error: any): Promise<string> {
  try {
    const rep = error?.context;
    if (rep && typeof rep.json === 'function') {
      const b = await rep.json();
      if (b?.error) return String(b.error);
    }
  } catch { /* ignoré */ }
  return error?.message || 'Erreur inconnue';
}

export type FicheLue = Partial<Fiche> & { resume?: string };

export async function lireAnnonce(texte: string): Promise<FicheLue> {
  const { data, error } = await supabase.functions.invoke('avis-valeur', { body: { action: 'lire_annonce', texte } });
  if (error) throw new Error(await messageErreur(error));
  return data.fiche as FicheLue;
}

export type PointModele = { titre: string; pourquoi: string; question: string };

export async function pointsModele(fiche: Fiche): Promise<PointModele[]> {
  const { data, error } = await supabase.functions.invoke('avis-valeur', {
    body: { action: 'points_modele', fiche: { marque: fiche.marque, modele: fiche.modele, motorisation: fiche.motorisation, version: fiche.version, carburant: fiche.carburant, annee: fiche.annee } },
  });
  if (error) throw new Error(await messageErreur(error));
  return (data.points ?? []) as PointModele[];
}

export function enPoints(p: PointModele[]): Point[] {
  return p.map((x, i) => ({ id: `ia-${i}`, titre: x.titre, niveau: 'a_verifier' as const, pourquoi: `${x.pourquoi} (à confirmer)`, question: x.question, origine: 'ia' as const }));
}

/** Ventes CarActif réelles du même modèle (les mandats de simulation sont exclus). */
export async function ventesInternes(fiche: Fiche): Promise<Comparable[]> {
  if (!fiche.marque || !fiche.modele) return [];
  let q = supabase
    .from('mandats')
    .select('id, marque, modele, annee, kilometrage, prix_affiche, date_vente')
    .in('statut', ['Vendu', 'Livré / garantie activée'])
    .eq('simulation', false)
    .ilike('marque', fiche.marque.trim())
    .ilike('modele', `${fiche.modele.trim()}%`)
    .order('date_vente', { ascending: false })
    .limit(20);
  if (fiche.annee) q = q.gte('annee', fiche.annee - 2).lte('annee', fiche.annee + 2);
  const { data, error } = await q;
  if (error) throw error;
  return (data ?? []).map((m: any) => ({
    id: `vente-${m.id}`,
    source: 'vente' as const,
    libelle: `${m.marque} ${m.modele} (vente CarActif)`,
    annee: m.annee,
    km: m.kilometrage,
    prix: m.prix_affiche,
  }));
}

export type AvisSauvegarde = { id: string; titre: string; annonce_url: string | null; donnees: any; updated_at: string; agent_id: string };

export async function listerAvis(): Promise<AvisSauvegarde[]> {
  const { data, error } = await supabase.from('avis_valeur').select('*').order('updated_at', { ascending: false }).limit(30);
  if (error) throw error;
  return (data ?? []) as AvisSauvegarde[];
}

export async function sauvegarderAvis(args: { id?: string; agentId: string; titre: string; annonceUrl: string; donnees: unknown }): Promise<string> {
  const ligne = { titre: args.titre, annonce_url: args.annonceUrl || null, donnees: args.donnees, updated_at: new Date().toISOString() };
  if (args.id) {
    const { error } = await supabase.from('avis_valeur').update(ligne).eq('id', args.id);
    if (error) throw error;
    return args.id;
  }
  const { data, error } = await supabase.from('avis_valeur').insert({ ...ligne, agent_id: args.agentId }).select('id').single();
  if (error) throw error;
  return data.id as string;
}

export async function supprimerAvis(id: string) {
  const { error } = await supabase.from('avis_valeur').delete().eq('id', id);
  if (error) throw error;
}
