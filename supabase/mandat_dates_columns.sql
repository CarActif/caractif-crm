-- À exécuter dans le SQL Editor Supabase si les colonnes n'existent pas encore
ALTER TABLE public.mandats
  ADD COLUMN IF NOT EXISTS date_signature date,
  ADD COLUMN IF NOT EXISTS date_publication date,
  ADD COLUMN IF NOT EXISTS date_vente date;
