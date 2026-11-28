-- =====================================================================
-- Demandes de contact (leads site public) — Partie 1
-- À exécuter dans le SQL Editor Supabase (projet tylvvlzyqiafqgptqxdr)
-- Ce script est idempotent (ré-exécutable sans risque).
--
-- Flux : un visiteur du site public remplit le formulaire de contact
-- (table alimentée par api/contact/submit.js, clé anon, INSERT only).
-- Les demandes "nouvelle" sont visibles de tous les commerciaux (liste
-- commune). "Prendre ce lead" = une UPDATE conditionnelle sur
-- commercial_id IS NULL : Postgres ne laisse gagner qu'une seule des
-- deux requêtes concurrentes (verrouillage de ligne standard), donc pas
-- besoin de fonction RPC dédiée pour l'atomicité.
--
-- Nommage volontairement différent de la table `contacts` déjà existante
-- (acheteur/vendeur rattachés à un mandat) : `demandes_contact` ne désigne
-- que les leads entrants du site, aucun rapport avec `contacts`.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 0 — Fonction utilitaire : id agent de l'utilisateur connecté.
-- Même convention que public.is_gerant() (gerant_espace_phase0_1.sql) :
-- SECURITY DEFINER pour être appelable depuis les policies RLS.
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.current_agent_id()
RETURNS uuid
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT id FROM public.agents WHERE user_id = auth.uid();
$$;

-- ---------------------------------------------------------------------
-- 1 — Table
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.demandes_contact (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nom text NOT NULL,
  prenom text NOT NULL,
  telephone text NOT NULL,
  email text NOT NULL,
  code_postal text,
  departement text,
  message text,
  statut text NOT NULL DEFAULT 'nouvelle'
    CHECK (statut IN ('nouvelle', 'attribuee', 'traitee', 'abandonnee')),
  commercial_id uuid REFERENCES public.agents(id) ON DELETE SET NULL,
  attribuee_le timestamptz,
  notes text,
  ip_hash text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT demandes_contact_cp_ou_dept CHECK (code_postal IS NOT NULL OR departement IS NOT NULL)
);

COMMENT ON TABLE public.demandes_contact IS
  'Demandes de contact issues du formulaire public (page Contact). Sans rapport avec la table contacts (acheteur/vendeur de mandat).';
COMMENT ON COLUMN public.demandes_contact.statut IS
  'nouvelle = visible de tous les commerciaux ; attribuee = prise par un commercial (commercial_id non nul) ; traitee/abandonnee = issue finale saisie par le commercial.';
COMMENT ON COLUMN public.demandes_contact.ip_hash IS
  'HMAC-SHA256 de l''IP du visiteur (jamais l''IP en clair) — sert uniquement au rate limiting anti-spam côté api/contact/submit.js, non exposé dans le CRM.';

CREATE INDEX IF NOT EXISTS idx_demandes_contact_statut ON public.demandes_contact(statut);
CREATE INDEX IF NOT EXISTS idx_demandes_contact_ip_hash_created ON public.demandes_contact(ip_hash, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_demandes_contact_commercial ON public.demandes_contact(commercial_id);
CREATE INDEX IF NOT EXISTS idx_demandes_contact_created_at ON public.demandes_contact(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_demandes_contact_departement ON public.demandes_contact(departement);

CREATE OR REPLACE FUNCTION public.set_demandes_contact_updated_at()
RETURNS trigger AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_demandes_contact_updated_at ON public.demandes_contact;
CREATE TRIGGER trg_demandes_contact_updated_at
  BEFORE UPDATE ON public.demandes_contact
  FOR EACH ROW EXECUTE FUNCTION public.set_demandes_contact_updated_at();

-- ---------------------------------------------------------------------
-- 1bis — Filet de sécurité : droits de base sur la table.
-- Les policies RLS ci-dessous FILTRENT les lignes, mais Postgres exige en
-- plus un GRANT de base sur la table pour les rôles anon/authenticated —
-- normalement posé automatiquement par Supabase au niveau du schéma, mais
-- on le pose explicitement ici pour ne plus en dépendre.
-- ---------------------------------------------------------------------
GRANT INSERT ON public.demandes_contact TO anon;
GRANT SELECT, UPDATE ON public.demandes_contact TO authenticated;

-- ---------------------------------------------------------------------
-- 2 — RLS
-- ---------------------------------------------------------------------
ALTER TABLE public.demandes_contact ENABLE ROW LEVEL SECURITY;

-- Insertion publique (anon, depuis api/contact/submit.js) : uniquement
-- des lignes "neuves" — impossible pour un visiteur de s'auto-attribuer
-- un commercial ou un autre statut via une requête forgée côté client.
DROP POLICY IF EXISTS "demandes_contact_insert_public" ON public.demandes_contact;
CREATE POLICY "demandes_contact_insert_public" ON public.demandes_contact
  FOR INSERT TO anon
  WITH CHECK (statut = 'nouvelle' AND commercial_id IS NULL AND attribuee_le IS NULL);

-- Lecture : tout commercial/gérant authentifié voit les demandes encore
-- "nouvelle" (liste commune) + ses propres leads attribués. Le gérant
-- voit tout grâce à is_gerant().
DROP POLICY IF EXISTS "demandes_contact_select_authenticated" ON public.demandes_contact;
CREATE POLICY "demandes_contact_select_authenticated" ON public.demandes_contact
  FOR SELECT TO authenticated
  USING (
    statut = 'nouvelle'
    OR commercial_id = public.current_agent_id()
    OR public.is_gerant()
  );

-- Écriture : un commercial peut (a) prendre un lead encore libre
-- (commercial_id IS NULL -> lui-même) ou (b) modifier un lead déjà sien
-- (statut, notes). Il ne peut jamais lire/modifier le lead d'un collègue,
-- ni se l'attribuer à un autre, ni le libérer (remettre à NULL) : seul le
-- gérant le peut, via is_gerant() qui court-circuite les deux clauses.
DROP POLICY IF EXISTS "demandes_contact_update_commercial" ON public.demandes_contact;
CREATE POLICY "demandes_contact_update_commercial" ON public.demandes_contact
  FOR UPDATE TO authenticated
  USING (
    commercial_id IS NULL
    OR commercial_id = public.current_agent_id()
    OR public.is_gerant()
  )
  WITH CHECK (
    commercial_id = public.current_agent_id()
    OR public.is_gerant()
  );

-- Suppression — réservée au gérant (ex : demande de spam/néfaste à retirer).
-- Un commercial ne peut jamais supprimer, même une demande qu'il a prise.
DROP POLICY IF EXISTS "demandes_contact_delete_gerant" ON public.demandes_contact;
CREATE POLICY "demandes_contact_delete_gerant" ON public.demandes_contact
  FOR DELETE TO authenticated
  USING (public.is_gerant());

NOTIFY pgrst, 'reload schema';
