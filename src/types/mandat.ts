/** Mandat véhicule — aligné sur la table Supabase `mandats`. */
export type Mandat = {
  id: string;
  agent_id?: string | null;
  user_id?: string | null;
  marque?: string | null;
  modele?: string | null;
  version?: string | null;
  finition?: string | null;
  annee?: number | null;
  kilometrage?: number | null;
  statut?: string | null;
  prix_net_vendeur?: number | null;
  commission_ttc?: number | null;
  prix_affiche?: number | null;
  /** true si la commission saisie diffère du barème forfaitaire */
  validation_requise?: boolean | null;
  photo_url?: string[] | null;
  contact_id?: string | null;
  vin?: string | null;
  immatriculation?: string | null;
  /** ISO date (YYYY-MM-DD) ou timestamptz */
  date_signature?: string | null;
  date_publication?: string | null;
  date_vente?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  [key: string]: unknown;
};

export type MandatDatesForm = {
  date_signature: string;
  date_publication: string;
  date_vente: string;
};

export const EMPTY_MANDAT_DATES: MandatDatesForm = {
  date_signature: '',
  date_publication: '',
  date_vente: '',
};
