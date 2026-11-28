-- Synchronisation schéma `mandats` avec le CRM React
-- À exécuter dans le SQL Editor Supabase (projet tylvvlzyqiafqgptqxdr)

-- Colonnes déjà présentes côté API (audit PostgREST) :
-- vin, immatriculation, date_signature, date_publication, date_vente, garantie,
-- contact_id, prix_net_vendeur, prix_affiche, commission_ttc, entretien, equipements, etc.

-- Colonne manquante provoquant l'erreur 400 sur EditVehicle / Facturation :
ALTER TABLE public.mandats
  ADD COLUMN IF NOT EXISTS validation_requise boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN public.mandats.validation_requise IS
  'true si commission_ttc diffère du barème forfaitaire (prix net vendeur)';

-- Colonnes optionnelles si un ancien environnement ne les a pas encore :
ALTER TABLE public.mandats
  ADD COLUMN IF NOT EXISTS vin text,
  ADD COLUMN IF NOT EXISTS immatriculation text,
  ADD COLUMN IF NOT EXISTS date_signature date,
  ADD COLUMN IF NOT EXISTS date_publication date,
  ADD COLUMN IF NOT EXISTS date_vente date,
  ADD COLUMN IF NOT EXISTS garantie text,
  ADD COLUMN IF NOT EXISTS contact_id uuid REFERENCES public.contacts(id) ON DELETE SET NULL;

-- Rafraîchir le cache schéma PostgREST (souvent automatique ; utile si l'API ne voit pas la colonne)
NOTIFY pgrst, 'reload schema';
