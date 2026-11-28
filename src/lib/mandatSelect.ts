/**
 * Colonnes mandats vérifiées sur le projet Supabase (PostgREST).
 * Ne pas inclure validation_requise tant que supabase/mandats_schema_sync.sql n'est pas exécuté.
 */

/** Champs formulaire édition mandat (+ jointure contact). */
export const MANDAT_EDIT_SELECT = `
  id,
  marque,
  modele,
  prix_net_vendeur,
  prix_affiche,
  commission_ttc,
  version,
  finition,
  annee,
  kilometrage,
  boite_vitesse,
  nb_portes,
  nb_places,
  couleur,
  couleur_interieure,
  critair,
  motorisation,
  energie,
  puissance_fiscale,
  puissance_din,
  departement,
  photo_url,
  defauts,
  entretien,
  garantie,
  equipements,
  pneu_av_g,
  pneu_av_d,
  pneu_ar_g,
  pneu_ar_d,
  pneu_av_g_int,
  pneu_av_d_int,
  pneu_ar_g_int,
  pneu_ar_d_int,
  plaquettes_av,
  plaquettes_ar,
  type_distribution,
  annee_distribution,
  huile_moteur,
  fuite_huile,
  embrayage,
  vibrations,
  commentaire_test,
  carrosserie,
  interieur,
  contact_id,
  vin,
  immatriculation,
  date_signature,
  date_publication,
  date_vente,
  validated_at,
  validated_by,
  contacts:contact_id (nom_complet)
`.replace(/\s+/g, ' ').trim();

/** Champs facturation (ventes par période). */
export const MANDAT_FACTURATION_SELECT =
  'id, modele, prix_net_vendeur, prix_affiche, commission_ttc, date_signature, date_publication, date_vente, statut, agent_id, photo_url';

/** Après migration SQL : ajouter validation_requise aux deux constantes ci-dessus. */
export const MANDAT_EDIT_SELECT_WITH_VALIDATION =
  MANDAT_EDIT_SELECT.replace(
    'commission_ttc,',
    'commission_ttc, validation_requise,'
  );

export const MANDAT_FACTURATION_SELECT_WITH_VALIDATION =
  'id, modele, prix_net_vendeur, prix_affiche, commission_ttc, validation_requise, date_signature, date_publication, date_vente, statut, agent_id, photo_url';
