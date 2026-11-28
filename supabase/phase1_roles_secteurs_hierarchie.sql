ALTER TYPE public.agent_role ADD VALUE IF NOT EXISTS 'chef_secteur';
-- (à exécuter avant le reste)
-- ============================================================
-- Phase 1 (B) : départements, superviseur, historique, RLS
-- ============================================================

-- 1. Colonnes
ALTER TABLE public.agents
  ADD COLUMN IF NOT EXISTS departements text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS superviseur_id uuid REFERENCES public.agents(id) ON DELETE SET NULL;

ALTER TABLE public.agents DROP CONSTRAINT IF EXISTS agents_departements_format;
ALTER TABLE public.agents ADD CONSTRAINT agents_departements_format
  CHECK (array_to_string(departements, ',') ~ '^((0[1-9]|[1-8][0-9]|9[0-5]|2A|2B|97[1-6])(,|$))*$');
ALTER TABLE public.agents DROP CONSTRAINT IF EXISTS agents_pas_son_propre_superviseur;
ALTER TABLE public.agents ADD CONSTRAINT agents_pas_son_propre_superviseur
  CHECK (superviseur_id IS NULL OR superviseur_id <> id);

ALTER TABLE public.contacts
  ADD COLUMN IF NOT EXISTS agent_id uuid REFERENCES public.agents(id) ON DELETE SET NULL DEFAULT public.current_agent_id();
CREATE INDEX IF NOT EXISTS idx_contacts_agent_id ON public.contacts(agent_id);
CREATE INDEX IF NOT EXISTS idx_agents_superviseur ON public.agents(superviseur_id);
CREATE INDEX IF NOT EXISTS idx_mandats_agent_id ON public.mandats(agent_id);

-- 2. Fonctions d'aide (SECURITY DEFINER pour éviter la récursion RLS)
CREATE OR REPLACE FUNCTION public.is_chef()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.agents WHERE user_id = auth.uid() AND role = 'chef_secteur');
$$;

-- vrai si l'agent cible est moi, ou (si je suis chef) un agent que je supervise, ou si je suis gérant
CREATE OR REPLACE FUNCTION public.can_access_agent(target uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT target IS NOT NULL AND (
    public.is_gerant()
    OR target = public.current_agent_id()
    OR (public.is_chef() AND EXISTS (
          SELECT 1 FROM public.agents a
          WHERE a.id = target AND a.superviseur_id = public.current_agent_id()))
  );
$$;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.agents (user_id, email, prenom, nom)
  VALUES (new.id, new.email,
          COALESCE(new.raw_user_meta_data->>'prenom', 'Nouveau'),
          COALESCE(new.raw_user_meta_data->>'nom', 'Commercial'));
  RETURN new;
END; $$;

REVOKE EXECUTE ON FUNCTION public.is_chef(), public.can_access_agent(uuid),
  public.is_gerant(), public.current_agent_id() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_chef(), public.can_access_agent(uuid),
  public.is_gerant(), public.current_agent_id() TO authenticated;

-- 3. Historique daté des changements
CREATE TABLE IF NOT EXISTS public.agents_historique (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  agent_id uuid NOT NULL REFERENCES public.agents(id) ON DELETE CASCADE,
  champ text NOT NULL,
  ancienne_valeur text,
  nouvelle_valeur text,
  modifie_par uuid REFERENCES public.agents(id) ON DELETE SET NULL,
  modifie_le timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_agents_historique_agent ON public.agents_historique(agent_id, modifie_le DESC);
ALTER TABLE public.agents_historique ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS agents_historique_select ON public.agents_historique;
CREATE POLICY agents_historique_select ON public.agents_historique FOR SELECT TO authenticated
  USING (public.is_gerant() OR agent_id = public.current_agent_id());
-- aucune policy d'écriture : seul le trigger (SECURITY DEFINER) écrit

CREATE OR REPLACE FUNCTION public.agents_garde_et_historique()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE who uuid := public.current_agent_id();
BEGIN
  IF TG_OP = 'UPDATE' THEN
    -- un non-gérant (session utilisateur) ne peut pas toucher aux champs sensibles
    IF auth.uid() IS NOT NULL AND NOT public.is_gerant() AND (
         NEW.role IS DISTINCT FROM OLD.role OR NEW.statut_contrat IS DISTINCT FROM OLD.statut_contrat
         OR NEW.superviseur_id IS DISTINCT FROM OLD.superviseur_id
         OR NEW.departements IS DISTINCT FROM OLD.departements OR NEW.actif IS DISTINCT FROM OLD.actif
         OR NEW.user_id IS DISTINCT FROM OLD.user_id) THEN
      RAISE EXCEPTION 'Modification réservée au gérant';
    END IF;
    IF NEW.role IS DISTINCT FROM OLD.role THEN
      INSERT INTO public.agents_historique(agent_id,champ,ancienne_valeur,nouvelle_valeur,modifie_par)
      VALUES (NEW.id,'role',OLD.role::text,NEW.role::text,who); END IF;
    IF NEW.statut_contrat IS DISTINCT FROM OLD.statut_contrat THEN
      INSERT INTO public.agents_historique(agent_id,champ,ancienne_valeur,nouvelle_valeur,modifie_par)
      VALUES (NEW.id,'statut_contrat',OLD.statut_contrat::text,NEW.statut_contrat::text,who); END IF;
    IF NEW.superviseur_id IS DISTINCT FROM OLD.superviseur_id THEN
      INSERT INTO public.agents_historique(agent_id,champ,ancienne_valeur,nouvelle_valeur,modifie_par)
      VALUES (NEW.id,'superviseur_id',OLD.superviseur_id::text,NEW.superviseur_id::text,who); END IF;
    IF NEW.departements IS DISTINCT FROM OLD.departements THEN
      INSERT INTO public.agents_historique(agent_id,champ,ancienne_valeur,nouvelle_valeur,modifie_par)
      VALUES (NEW.id,'departements',array_to_string(OLD.departements,','),array_to_string(NEW.departements,','),who); END IF;
    IF NEW.actif IS DISTINCT FROM OLD.actif THEN
      INSERT INTO public.agents_historique(agent_id,champ,ancienne_valeur,nouvelle_valeur,modifie_par)
      VALUES (NEW.id,'actif',OLD.actif::text,NEW.actif::text,who); END IF;
  END IF;
  RETURN NEW;
END; $$;
DROP TRIGGER IF EXISTS trg_agents_garde_historique ON public.agents;
CREATE TRIGGER trg_agents_garde_historique BEFORE UPDATE ON public.agents
  FOR EACH ROW EXECUTE FUNCTION public.agents_garde_et_historique();

-- 4. RLS agents : suppression de la faille « Droit total agents » (public, ALL, true)
DROP POLICY IF EXISTS "Droit total agents" ON public.agents;
DROP POLICY IF EXISTS agents_select_public ON public.agents;
CREATE POLICY agents_select_public ON public.agents FOR SELECT TO anon
  USING (actif IS NOT FALSE);   -- page « Équipe » du site public

-- 5. RLS mandats
DROP POLICY IF EXISTS "Droit total mandats" ON public.mandats;
DROP POLICY IF EXISTS "Enable all for authenticated users" ON public.mandats;
DROP POLICY IF EXISTS "Enable read access for authenticated users" ON public.mandats;
DROP POLICY IF EXISTS "Lien user_id mandats" ON public.mandats;
DROP POLICY IF EXISTS mandats_public_catalogue ON public.mandats;
DROP POLICY IF EXISTS mandats_select_scope ON public.mandats;
DROP POLICY IF EXISTS mandats_insert_scope ON public.mandats;
DROP POLICY IF EXISTS mandats_update_scope ON public.mandats;
DROP POLICY IF EXISTS mandats_delete_scope ON public.mandats;
CREATE POLICY mandats_public_catalogue ON public.mandats FOR SELECT TO anon
  USING (statut IN ('Publié','Sous offre','Vendu'));
CREATE POLICY mandats_select_scope ON public.mandats FOR SELECT TO authenticated
  USING (public.is_gerant() OR user_id = auth.uid() OR public.can_access_agent(agent_id));
CREATE POLICY mandats_insert_scope ON public.mandats FOR INSERT TO authenticated
  WITH CHECK (public.is_gerant() OR user_id = auth.uid() OR public.can_access_agent(agent_id));
CREATE POLICY mandats_update_scope ON public.mandats FOR UPDATE TO authenticated
  USING (public.is_gerant() OR user_id = auth.uid() OR public.can_access_agent(agent_id))
  WITH CHECK (public.is_gerant() OR user_id = auth.uid() OR public.can_access_agent(agent_id));
CREATE POLICY mandats_delete_scope ON public.mandats FOR DELETE TO authenticated
  USING (public.is_gerant() OR user_id = auth.uid() OR agent_id = public.current_agent_id());

-- 6. RLS contacts (contiennent IBAN/BIC) et mandate_contacts
DROP POLICY IF EXISTS "Allow authenticated delete" ON public.contacts;
DROP POLICY IF EXISTS "Allow authenticated insert" ON public.contacts;
DROP POLICY IF EXISTS "Allow authenticated read" ON public.contacts;
DROP POLICY IF EXISTS "Allow authenticated update" ON public.contacts;
CREATE POLICY contacts_select_scope ON public.contacts FOR SELECT TO authenticated
  USING (public.can_access_agent(agent_id)
         OR EXISTS (SELECT 1 FROM public.mandats m WHERE m.contact_id = contacts.id)
         OR EXISTS (SELECT 1 FROM public.mandate_contacts mc WHERE mc.contact_id = contacts.id));
CREATE POLICY contacts_insert_scope ON public.contacts FOR INSERT TO authenticated
  WITH CHECK (public.can_access_agent(agent_id));
CREATE POLICY contacts_update_scope ON public.contacts FOR UPDATE TO authenticated
  USING (public.can_access_agent(agent_id)
         OR EXISTS (SELECT 1 FROM public.mandats m WHERE m.contact_id = contacts.id))
  WITH CHECK (public.can_access_agent(agent_id)
         OR EXISTS (SELECT 1 FROM public.mandats m WHERE m.contact_id = contacts.id));
CREATE POLICY contacts_delete_scope ON public.contacts FOR DELETE TO authenticated
  USING (public.can_access_agent(agent_id));

DROP POLICY IF EXISTS "Allow authenticated read" ON public.mandate_contacts;
DROP POLICY IF EXISTS mandate_contacts_scope ON public.mandate_contacts;
CREATE POLICY mandate_contacts_scope ON public.mandate_contacts FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.mandats m WHERE m.id = mandate_contacts.mandate_id))
  WITH CHECK (EXISTS (SELECT 1 FROM public.mandats m WHERE m.id = mandate_contacts.mandate_id));
