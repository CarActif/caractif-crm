-- Schéma "Checklist qualité" (234 points de contrôle par mandat)
-- À exécuter dans le SQL Editor Supabase (projet tylvvlzyqiafqgptqxdr), avant checklist_seed.sql.
--
-- 3 tables :
--   checklist_categories          : les grandes catégories (10 aujourd'hui)
--   checklist_points              : le catalogue des points de contrôle, rattachés à une catégorie
--   mandat_checklist_responses    : 1 ligne par (mandat, point) = statut + commentaire saisis par l'agent
--
-- Le nombre total de points n'est JAMAIS codé en dur côté application : il se déduit
-- toujours d'un COUNT(*) sur checklist_points (is_active = true). Ajouter/retirer/désactiver
-- un point ici suffit à faire évoluer "142/234" côté CRM, sans rien changer au code.

-- 1) Catégories ---------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.checklist_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  label text NOT NULL,
  display_order integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.checklist_categories IS
  'Grandes catégories de la checklist qualité véhicule (ex: Carrosserie, Freinage...).';

-- 2) Catalogue des points ------------------------------------------------
CREATE TABLE IF NOT EXISTS public.checklist_points (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id uuid NOT NULL REFERENCES public.checklist_categories(id) ON DELETE CASCADE,
  display_order integer NOT NULL,
  label text NOT NULL,
  method text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.checklist_points IS
  'Catalogue des points de contrôle qualité. Le total "234" = COUNT(*) WHERE is_active, jamais codé en dur.';
COMMENT ON COLUMN public.checklist_points.method IS
  'Méthode de vérification : Visuel, Fonctionnel, Essai routier, Vérif. en ligne, etc.';
COMMENT ON COLUMN public.checklist_points.is_active IS
  'Permet de retirer un point du catalogue (et du compteur) sans supprimer l''historique des réponses déjà saisies.';

CREATE INDEX IF NOT EXISTS idx_checklist_points_category ON public.checklist_points(category_id);

-- 3) Réponses par mandat --------------------------------------------------
CREATE TABLE IF NOT EXISTS public.mandat_checklist_responses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mandat_id uuid NOT NULL REFERENCES public.mandats(id) ON DELETE CASCADE,
  point_id uuid NOT NULL REFERENCES public.checklist_points(id) ON DELETE CASCADE,
  status text CHECK (status IN ('ok', 'a_signaler', 'defaut_majeur', 'na')),
  comment text,
  highlighted boolean NOT NULL DEFAULT false,
  checked_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  checked_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (mandat_id, point_id)
);

COMMENT ON TABLE public.mandat_checklist_responses IS
  'Résultat de contrôle qualité pour un point donné, sur un mandat donné. status = null tant que le point n''a pas été vérifié.';
COMMENT ON COLUMN public.mandat_checklist_responses.status IS
  'ok = point conforme, a_signaler = anomalie mineure, defaut_majeur = anomalie bloquante, na = non applicable à ce véhicule.';
COMMENT ON COLUMN public.mandat_checklist_responses.highlighted IS
  'Mise en avant manuelle par l''agent dans le rapport imprimable (en plus des défauts/signalements remontés automatiquement).';

CREATE INDEX IF NOT EXISTS idx_mandat_checklist_responses_mandat ON public.mandat_checklist_responses(mandat_id);
CREATE INDEX IF NOT EXISTS idx_mandat_checklist_responses_point ON public.mandat_checklist_responses(point_id);

-- updated_at auto ---------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_checklist_response_updated_at()
RETURNS trigger AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_checklist_response_updated_at ON public.mandat_checklist_responses;
CREATE TRIGGER trg_checklist_response_updated_at
  BEFORE UPDATE ON public.mandat_checklist_responses
  FOR EACH ROW
  EXECUTE FUNCTION public.set_checklist_response_updated_at();

-- RLS -----------------------------------------------------------------
-- Hypothèse alignée sur le reste du CRM (accès partagé entre agents connectés,
-- pas de cloisonnement par agent_id sur les mandats) : tout utilisateur authentifié
-- peut lire le catalogue et lire/écrire les réponses. Le catalogue lui-même
-- (catégories/points) n'est modifiable que via le SQL Editor (service role),
-- pas depuis l'app.
ALTER TABLE public.checklist_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.checklist_points ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mandat_checklist_responses ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "checklist_categories_select" ON public.checklist_categories;
CREATE POLICY "checklist_categories_select" ON public.checklist_categories
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "checklist_points_select" ON public.checklist_points;
CREATE POLICY "checklist_points_select" ON public.checklist_points
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "mandat_checklist_responses_select" ON public.mandat_checklist_responses;
CREATE POLICY "mandat_checklist_responses_select" ON public.mandat_checklist_responses
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "mandat_checklist_responses_insert" ON public.mandat_checklist_responses;
CREATE POLICY "mandat_checklist_responses_insert" ON public.mandat_checklist_responses
  FOR INSERT TO authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "mandat_checklist_responses_update" ON public.mandat_checklist_responses;
CREATE POLICY "mandat_checklist_responses_update" ON public.mandat_checklist_responses
  FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

NOTIFY pgrst, 'reload schema';
