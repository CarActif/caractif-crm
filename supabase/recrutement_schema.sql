-- =====================================================================
-- Recrutement (Partie 3) — postes ouverts + candidatures
-- À exécuter dans le SQL Editor Supabase (projet tylvvlzyqiafqgptqxdr)
-- Ce script est idempotent (ré-exécutable sans risque).
--
-- Espace réservé au GÉRANT uniquement (ni lecture ni écriture pour un
-- commercial), vérifié par RLS — pas seulement masqué côté CRM.
-- Réutilise public.is_gerant() (gerant_espace_phase0_1.sql).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1 — Table des postes à pourvoir
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.postes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  titre text NOT NULL,
  description text NOT NULL,
  type_contrat text NOT NULL,
  lieu text NOT NULL,
  statut text NOT NULL DEFAULT 'ouvert' CHECK (statut IN ('ouvert', 'ferme')),
  created_by uuid REFERENCES public.agents(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.postes IS 'Offres d''emploi publiées par le gérant, visibles sur la page Recrutement du site public quand statut = ouvert.';

CREATE INDEX IF NOT EXISTS idx_postes_statut ON public.postes(statut);

CREATE OR REPLACE FUNCTION public.set_postes_updated_at()
RETURNS trigger AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_postes_updated_at ON public.postes;
CREATE TRIGGER trg_postes_updated_at
  BEFORE UPDATE ON public.postes
  FOR EACH ROW EXECUTE FUNCTION public.set_postes_updated_at();

ALTER TABLE public.postes ENABLE ROW LEVEL SECURITY;

-- Lecture publique des postes ouverts uniquement (site public, clé anon) ;
-- le gérant voit aussi les postes fermés (gestion dans le CRM).
DROP POLICY IF EXISTS "postes_select_public" ON public.postes;
CREATE POLICY "postes_select_public" ON public.postes
  FOR SELECT TO anon, authenticated
  USING (statut = 'ouvert' OR public.is_gerant());

-- Écriture 100% réservée au gérant (créer/modifier/fermer/rouvrir/supprimer).
DROP POLICY IF EXISTS "postes_write_gerant" ON public.postes;
CREATE POLICY "postes_write_gerant" ON public.postes
  FOR ALL TO authenticated
  USING (public.is_gerant())
  WITH CHECK (public.is_gerant());

-- ---------------------------------------------------------------------
-- 2 — Table des candidatures
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.candidatures (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  poste_id uuid REFERENCES public.postes(id) ON DELETE SET NULL,
  nom text NOT NULL,
  telephone text NOT NULL,
  email text,
  message text,
  cv_path text,
  statut text NOT NULL DEFAULT 'nouveau'
    CHECK (statut IN ('nouveau', 'contacte', 'entretien', 'refuse', 'embauche')),
  notes text,
  ip_hash text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.candidatures IS 'Candidatures reçues depuis le site public (poste_id NULL = candidature spontanée). Réservé au gérant.';
COMMENT ON COLUMN public.candidatures.cv_path IS 'Chemin de stockage dans le bucket privé candidatures-cv, jamais une URL publique. Lecture via URL signée côté CRM (gérant uniquement).';

CREATE INDEX IF NOT EXISTS idx_candidatures_poste ON public.candidatures(poste_id);
CREATE INDEX IF NOT EXISTS idx_candidatures_statut ON public.candidatures(statut);
CREATE INDEX IF NOT EXISTS idx_candidatures_ip_hash_created ON public.candidatures(ip_hash, created_at DESC);

DROP TRIGGER IF EXISTS trg_candidatures_updated_at ON public.candidatures;
CREATE TRIGGER trg_candidatures_updated_at
  BEFORE UPDATE ON public.candidatures
  FOR EACH ROW EXECUTE FUNCTION public.set_postes_updated_at();

ALTER TABLE public.candidatures ENABLE ROW LEVEL SECURITY;

-- Insertion publique (anon, depuis api/candidatures/submit.js) : toujours
-- au statut initial "nouveau", jamais pré-assignée.
DROP POLICY IF EXISTS "candidatures_insert_public" ON public.candidatures;
CREATE POLICY "candidatures_insert_public" ON public.candidatures
  FOR INSERT TO anon
  WITH CHECK (statut = 'nouveau');

-- Lecture/écriture 100% réservées au gérant — un commercial n'a aucun
-- accès, même en forçant une requête depuis la console du navigateur.
DROP POLICY IF EXISTS "candidatures_all_gerant" ON public.candidatures;
CREATE POLICY "candidatures_all_gerant" ON public.candidatures
  FOR ALL TO authenticated
  USING (public.is_gerant())
  WITH CHECK (public.is_gerant());

-- ---------------------------------------------------------------------
-- 3 — Bucket de stockage PRIVÉ pour les CV
-- Le bucket lui-même limite type et taille (défense en profondeur, en plus
-- de la validation faite côté formulaire) : 5 Mo max, PDF/Word uniquement.
-- ---------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'candidatures-cv',
  'candidatures-cv',
  false,
  5242880,
  ARRAY['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document']
)
ON CONFLICT (id) DO UPDATE SET
  public = false,
  file_size_limit = 5242880,
  allowed_mime_types = ARRAY['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];

-- Upload public (le candidat envoie son propre CV directement depuis le
-- site, avant l'appel à api/candidatures/submit.js qui enregistre juste le
-- chemin renvoyé). Pas de lecture publique : bucket "public = false" déjà
-- suffisant, mais on verrouille aussi explicitement via RLS.
DROP POLICY IF EXISTS "candidatures_cv_insert_public" ON storage.objects;
CREATE POLICY "candidatures_cv_insert_public" ON storage.objects
  FOR INSERT TO anon, authenticated
  WITH CHECK (bucket_id = 'candidatures-cv');

DROP POLICY IF EXISTS "candidatures_cv_select_gerant" ON storage.objects;
CREATE POLICY "candidatures_cv_select_gerant" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'candidatures-cv' AND public.is_gerant());

NOTIFY pgrst, 'reload schema';
