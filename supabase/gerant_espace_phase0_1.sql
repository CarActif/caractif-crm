-- =====================================================================
-- Espace Gérant — Phase 0 (sécurité) + Phase 1 (vue d'ensemble + finance)
-- À exécuter dans le SQL Editor Supabase (projet tylvvlzyqiafqgptqxdr)
-- Ce script est idempotent (ré-exécutable sans risque).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 0.1 — Réparer le lien agents.user_id (bug découvert ce soir : la ligne
-- agent "réelle" de Willy Fournier n'a jamais été reliée à son compte de
-- connexion, d'où "Salut utilisateur" au lieu de son prénom, et l'échec
-- de création de mandat avant le fix agent_id de ce soir).
-- ---------------------------------------------------------------------
UPDATE public.agents
SET user_id = '0cbc80c7-a028-4a28-a7a1-6562a4bc1aa6'
WHERE id = '5b7ffdb3-f224-44eb-9158-0eca4a626197'
  AND user_id IS NULL;

-- Empêche que ce bug (deux lignes agent pour la même personne, lien
-- dupliqué ou orphelin) ne se reproduise.
ALTER TABLE public.agents
  ADD CONSTRAINT agents_user_id_unique UNIQUE (user_id);

-- ---------------------------------------------------------------------
-- 0.2 — Rôle & statut contractuel sur agents (pas de nouvelle table
-- "profiles" : agents joue déjà ce rôle, et une 2e table d'identité
-- ne ferait que recréer le bug du dessus).
-- ---------------------------------------------------------------------
DO $$ BEGIN
  CREATE TYPE public.agent_role AS ENUM ('commercial', 'gerant');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.agent_statut_contrat AS ENUM ('VDI', 'CDI_essai', 'CDI_confirme');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE public.agents
  ADD COLUMN IF NOT EXISTS role public.agent_role NOT NULL DEFAULT 'commercial',
  ADD COLUMN IF NOT EXISTS statut_contrat public.agent_statut_contrat,
  ADD COLUMN IF NOT EXISTS actif boolean NOT NULL DEFAULT true;

COMMENT ON COLUMN public.agents.role IS
  'commercial = espace standard, gerant = accès complet à /gerant. Un seul gérant prévu au départ, structure prête pour en ajouter d''autres.';

-- ---------------------------------------------------------------------
-- 0.2bis — Compte gérant (Charles). L'ancien compte auth charles@caractif.fr
-- va être supprimé puis recréé (mot de passe perdu) — son user_id va donc
-- changer. On ne colle jamais d'UUID en dur ici : tout est résolu par
-- email, pour rester valable après la recréation du compte.
--
-- ÉTAPE A — à exécuter MAINTENANT, avant de supprimer le compte dans
-- Authentication → Users (évite une éventuelle erreur de contrainte si
-- l'ancien user_id est référencé) :
UPDATE public.agents
SET user_id = NULL
WHERE email = 'charles@caractif.fr';

-- ÉTAPE B — à exécuter APRÈS avoir recréé le compte charles@caractif.fr
-- (une fois qu'il existe à nouveau dans Authentication → Users) : relie
-- la fiche agent existante au nouveau compte et lui donne le rôle gérant.
UPDATE public.agents
SET user_id = (SELECT id FROM auth.users WHERE email = 'charles@caractif.fr'),
    role = 'gerant'
WHERE email = 'charles@caractif.fr';
-- Si cette étape ne fait rien ("0 rows"), c'est que le compte n'a pas
-- encore été recréé, ou que l'email diffère — vérifier avant de relancer.

-- ---------------------------------------------------------------------
-- 0.3 — Fonction utilitaire : l'utilisateur connecté est-il gérant ?
-- SECURITY DEFINER pour pouvoir être appelée depuis les policies RLS
-- sans dépendre des droits de lecture de l'appelant sur `agents`.
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_gerant()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.agents
    WHERE user_id = auth.uid() AND role = 'gerant'
  );
$$;

-- ---------------------------------------------------------------------
-- 0.4 — Verrouillage anti-élévation de privilège sur `agents`.
-- Aujourd'hui n'importe quel commercial connecté peut, via la console
-- du navigateur, s'auto-attribuer role='gerant' ou usurper le user_id
-- d'un collègue. On resserre : la colonne role/user_id ne se modifie
-- que par un gérant, ou par le trigger d'auto-création à l'inscription.
-- La lecture reste ouverte à tout authentifié (nécessaire pour
-- l'annuaire/les sélecteurs d'agent déjà utilisés dans le CRM).
-- ---------------------------------------------------------------------
ALTER TABLE public.agents ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "agents_select_authenticated" ON public.agents;
CREATE POLICY "agents_select_authenticated" ON public.agents
  FOR SELECT TO authenticated USING (true);

-- Un agent peut modifier ses propres infos de profil (téléphone, photo,
-- secteur) mais jamais son propre rôle ni se relier à un autre user_id.
DROP POLICY IF EXISTS "agents_update_self" ON public.agents;
CREATE POLICY "agents_update_self" ON public.agents
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (
    user_id = auth.uid()
    AND role = (SELECT role FROM public.agents a WHERE a.id = agents.id)
  );

-- Seul un gérant peut changer un rôle, réassigner un user_id, activer/
-- désactiver un agent, ou créer/supprimer des lignes agent.
DROP POLICY IF EXISTS "agents_write_gerant" ON public.agents;
CREATE POLICY "agents_write_gerant" ON public.agents
  FOR ALL TO authenticated
  USING (public.is_gerant())
  WITH CHECK (public.is_gerant());

NOTIFY pgrst, 'reload schema';

-- ---------------------------------------------------------------------
-- 1.1 — Objectifs de vente (édités par le gérant, historisés par
-- date d'effet : un changement en cours de mois ne modifie jamais
-- rétroactivement la progression déjà affichée pour la période passée,
-- puisqu'on prend toujours la ligne dont date_effet <= date évaluée).
-- statut_contrat NULL = objectif global équipe (CA + nb ventes cible).
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.objectifs_ventes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  statut_contrat public.agent_statut_contrat,
  ca_cible numeric(10,2),
  ventes_cible integer,
  date_effet date NOT NULL,
  created_by uuid REFERENCES public.agents(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.objectifs_ventes IS
  'Historique des objectifs. La valeur "active" à une date donnée = la ligne la plus récente dont date_effet <= date, par statut_contrat (NULL = objectif global).';

CREATE INDEX IF NOT EXISTS idx_objectifs_ventes_statut_date
  ON public.objectifs_ventes (statut_contrat, date_effet DESC);

ALTER TABLE public.objectifs_ventes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "objectifs_ventes_select_authenticated" ON public.objectifs_ventes;
CREATE POLICY "objectifs_ventes_select_authenticated" ON public.objectifs_ventes
  FOR SELECT TO authenticated USING (true);
  -- lecture ouverte : un commercial doit pouvoir voir son propre objectif
  -- (progression VDI→CDI, point 4). Seule l'écriture est réservée au gérant.

DROP POLICY IF EXISTS "objectifs_ventes_write_gerant" ON public.objectifs_ventes;
CREATE POLICY "objectifs_ventes_write_gerant" ON public.objectifs_ventes
  FOR INSERT TO authenticated WITH CHECK (public.is_gerant());

DROP POLICY IF EXISTS "objectifs_ventes_update_gerant" ON public.objectifs_ventes;
CREATE POLICY "objectifs_ventes_update_gerant" ON public.objectifs_ventes
  FOR UPDATE TO authenticated USING (public.is_gerant()) WITH CHECK (public.is_gerant());

DROP POLICY IF EXISTS "objectifs_ventes_delete_gerant" ON public.objectifs_ventes;
CREATE POLICY "objectifs_ventes_delete_gerant" ON public.objectifs_ventes
  FOR DELETE TO authenticated USING (public.is_gerant());

-- ---------------------------------------------------------------------
-- 1.2 — Charges fixes réelles vs budget, saisie manuelle mensuelle
-- (assurance, publicité, administratif...).
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.charges_fixes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mois date NOT NULL, -- convention : 1er du mois
  categorie text NOT NULL,
  budget numeric(10,2) NOT NULL DEFAULT 0,
  reel numeric(10,2) NOT NULL DEFAULT 0,
  created_by uuid REFERENCES public.agents(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (mois, categorie)
);

ALTER TABLE public.charges_fixes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "charges_fixes_all_gerant" ON public.charges_fixes;
CREATE POLICY "charges_fixes_all_gerant" ON public.charges_fixes
  FOR ALL TO authenticated
  USING (public.is_gerant())
  WITH CHECK (public.is_gerant());
  -- 100% réservé au gérant : ce sont des données financières internes,
  -- pas un objectif que les commerciaux ont besoin de consulter.

-- ---------------------------------------------------------------------
-- 1.3 — Workflow de validation sur les mandats hors barème (réutilise
-- validation_requise, déjà existant, au lieu d'un nouveau statut).
-- ---------------------------------------------------------------------
ALTER TABLE public.mandats
  ADD COLUMN IF NOT EXISTS validated_by uuid REFERENCES public.agents(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS validated_at timestamptz;

NOTIFY pgrst, 'reload schema';
