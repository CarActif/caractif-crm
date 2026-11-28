-- Corrige le type de la colonne `critair` sur la table `mandats`.
-- Actuellement en `integer`, elle ne peut stocker que 1-5.
-- Or l'UI propose aussi "verte" (vignette verte) et "non éligible",
-- ce qui provoque l'erreur : invalid input syntax for type integer: "verte"
-- À exécuter dans le SQL Editor Supabase (projet tylvvlzyqiafqgptqxdr)

ALTER TABLE public.mandats
  ALTER COLUMN critair TYPE text USING critair::text;

-- Rafraîchir le cache schéma PostgREST
NOTIFY pgrst, 'reload schema';
