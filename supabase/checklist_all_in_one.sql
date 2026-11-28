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
-- Seed du catalogue "Checklist qualité" — 10 catégories, 234 points de contrôle.
-- À exécuter dans le SQL Editor Supabase APRÈS checklist_schema.sql.
-- Idempotent : peut être rejoué sans dupliquer les lignes (ON CONFLICT / anti-join sur le libellé).

-- 1) Catégories -----------------------------------------------------------
INSERT INTO public.checklist_categories (code, label, display_order) VALUES
  ('documents_identification',        'Documents, historique & identification',            1),
  ('pneus_jantes_secours',            'Pneumatiques, jantes & secours',                     2),
  ('carrosserie_alignements_peinture','Carrosserie, alignements & peinture',                3),
  ('vitrage_optiques_joints',         'Vitrage, optiques & joints',                         4),
  ('eclairage_signalisation',         'Éclairage & signalisation (test fonctionnel)',       5),
  ('habitacle_garnitures_confort',    'Habitacle, garnitures & confort',                    6),
  ('equipements_electroniques_aides', 'Équipements électroniques & aides à la conduite',    7),
  ('baie_moteur_fluides_batterie',    'Baie moteur, fluides & batterie',                    8),
  ('freinage_chassis_dessous',        'Freinage, châssis & dessous de caisse',              9),
  ('essai_routier_dynamique',         'Essai routier dynamique (nécessite conduite réelle)', 10)
ON CONFLICT (code) DO UPDATE SET label = EXCLUDED.label, display_order = EXCLUDED.display_order;

-- 2) Points de contrôle ----------------------------------------------------
INSERT INTO public.checklist_points (category_id, display_order, label, method)
SELECT c.id, v.display_order, v.label, v.method
FROM (VALUES
  -- 1. Documents, historique & identification (10)
  ('documents_identification', 1, 'Cohérence VIN — carte grise', 'Visuel'),
  ('documents_identification', 2, 'Cohérence VIN — plaque constructeur sous capot', 'Visuel'),
  ('documents_identification', 3, 'Cohérence VIN — gravage pare-brise', 'Visuel'),
  ('documents_identification', 4, 'Contrôle technique — présence, validité <6 mois, sans contre-visite critique', 'Visuel document'),
  ('documents_identification', 5, 'HistoVec / non-gage — conformité, absence de gage ou opposition', 'Vérif. en ligne'),
  ('documents_identification', 6, 'Carnet d''entretien & factures — présence et continuité', 'Visuel document'),
  ('documents_identification', 7, 'Cohérence du nombre d''anciens propriétaires', 'Visuel document'),
  ('documents_identification', 8, 'Clés — présence et fonctionnement des 2 doubles', 'Fonctionnel'),
  ('documents_identification', 9, 'Manuels — notice d''utilisation et carnet de bord', 'Visuel'),
  ('documents_identification', 10, 'Titre de propriété — carte grise au nom du vendeur', 'Visuel document'),

  -- 2. Pneumatiques, jantes & secours (25)
  ('pneus_jantes_secours', 1, 'Témoin d''usure extérieur AV Gauche', 'Visuel'),
  ('pneus_jantes_secours', 2, 'Témoin d''usure extérieur AV Droit', 'Visuel'),
  ('pneus_jantes_secours', 3, 'Témoin d''usure extérieur AR Gauche', 'Visuel'),
  ('pneus_jantes_secours', 4, 'Témoin d''usure extérieur AR Droit', 'Visuel'),
  ('pneus_jantes_secours', 5, 'Témoin d''usure intérieur AV Gauche (parallélisme)', 'Visuel'),
  ('pneus_jantes_secours', 6, 'Témoin d''usure intérieur AV Droit (parallélisme)', 'Visuel'),
  ('pneus_jantes_secours', 7, 'Témoin d''usure intérieur AR Gauche (parallélisme)', 'Visuel'),
  ('pneus_jantes_secours', 8, 'Témoin d''usure intérieur AR Droit (parallélisme)', 'Visuel'),
  ('pneus_jantes_secours', 9, 'État flancs (craquelures/hernies) AV Gauche', 'Visuel'),
  ('pneus_jantes_secours', 10, 'État flancs AV Droit', 'Visuel'),
  ('pneus_jantes_secours', 11, 'État flancs AR Gauche', 'Visuel'),
  ('pneus_jantes_secours', 12, 'État flancs AR Droit', 'Visuel'),
  ('pneus_jantes_secours', 13, 'Code DOT (année fabrication) AV Gauche', 'Visuel'),
  ('pneus_jantes_secours', 14, 'Code DOT AV Droit', 'Visuel'),
  ('pneus_jantes_secours', 15, 'Code DOT AR Gauche', 'Visuel'),
  ('pneus_jantes_secours', 16, 'Code DOT AR Droit', 'Visuel'),
  ('pneus_jantes_secours', 17, 'État esthétique jante AV Gauche', 'Visuel'),
  ('pneus_jantes_secours', 18, 'État esthétique jante AV Droit', 'Visuel'),
  ('pneus_jantes_secours', 19, 'État esthétique jante AR Gauche', 'Visuel'),
  ('pneus_jantes_secours', 20, 'État esthétique jante AR Droit', 'Visuel'),
  ('pneus_jantes_secours', 21, 'Conformité marques/modèles par essieu', 'Visuel'),
  ('pneus_jantes_secours', 22, 'Roue de secours / kit anti-crevaison', 'Visuel'),
  ('pneus_jantes_secours', 23, 'Outillage de bord (cric, clé, anneau remorquage)', 'Visuel'),
  ('pneus_jantes_secours', 24, 'Écrou antivol — présence douille', 'Visuel'),
  ('pneus_jantes_secours', 25, 'Pression visuelle des 4 roues', 'Visuel'),

  -- 3. Carrosserie, alignements & peinture (37)
  ('carrosserie_alignements_peinture', 1, 'État peinture — Pare-chocs AV', 'Visuel'),
  ('carrosserie_alignements_peinture', 2, 'État peinture — Capot', 'Visuel'),
  ('carrosserie_alignements_peinture', 3, 'État peinture — Aile AV Gauche', 'Visuel'),
  ('carrosserie_alignements_peinture', 4, 'État peinture — Aile AV Droite', 'Visuel'),
  ('carrosserie_alignements_peinture', 5, 'État peinture — Porte AV Gauche', 'Visuel'),
  ('carrosserie_alignements_peinture', 6, 'État peinture — Porte AV Droite', 'Visuel'),
  ('carrosserie_alignements_peinture', 7, 'État peinture — Porte AR Gauche', 'Visuel'),
  ('carrosserie_alignements_peinture', 8, 'État peinture — Porte AR Droite', 'Visuel'),
  ('carrosserie_alignements_peinture', 9, 'État peinture — Bas de caisse Gauche', 'Visuel'),
  ('carrosserie_alignements_peinture', 10, 'État peinture — Bas de caisse Droit', 'Visuel'),
  ('carrosserie_alignements_peinture', 11, 'État peinture — Aile AR Gauche', 'Visuel'),
  ('carrosserie_alignements_peinture', 12, 'État peinture — Aile AR Droite', 'Visuel'),
  ('carrosserie_alignements_peinture', 13, 'État peinture — Toit', 'Visuel'),
  ('carrosserie_alignements_peinture', 14, 'État peinture — Coffre/Hayon', 'Visuel'),
  ('carrosserie_alignements_peinture', 15, 'État peinture — Pare-chocs AR', 'Visuel'),
  ('carrosserie_alignements_peinture', 16, 'Différence teinte à la lumière — Capot/Ailes', 'Visuel (lumière rasante)'),
  ('carrosserie_alignements_peinture', 17, 'Différence teinte — Portes Gauches', 'Visuel'),
  ('carrosserie_alignements_peinture', 18, 'Différence teinte — Portes Droites', 'Visuel'),
  ('carrosserie_alignements_peinture', 19, 'Différence teinte — Ailes AR/Coffre', 'Visuel'),
  ('carrosserie_alignements_peinture', 20, 'Différence teinte — Pare-chocs/Carrosserie', 'Visuel'),
  ('carrosserie_alignements_peinture', 21, 'Jeu d''écartement — Capot/Ailes', 'Visuel'),
  ('carrosserie_alignements_peinture', 22, 'Jeu d''écartement — Portes/Ailes AV', 'Visuel'),
  ('carrosserie_alignements_peinture', 23, 'Jeu d''écartement — Portes AV/AR', 'Visuel'),
  ('carrosserie_alignements_peinture', 24, 'Jeu d''écartement — Portes/Ailes AR', 'Visuel'),
  ('carrosserie_alignements_peinture', 25, 'Jeu d''écartement — Coffre/Ailes AR', 'Visuel'),
  ('carrosserie_alignements_peinture', 26, 'Seuil de porte AV Gauche (infiltration/choc)', 'Visuel'),
  ('carrosserie_alignements_peinture', 27, 'Seuil de porte AV Droit', 'Visuel'),
  ('carrosserie_alignements_peinture', 28, 'Seuil de porte AR Gauche', 'Visuel'),
  ('carrosserie_alignements_peinture', 29, 'Seuil de porte AR Droit', 'Visuel'),
  ('carrosserie_alignements_peinture', 30, 'Montants B', 'Visuel'),
  ('carrosserie_alignements_peinture', 31, 'Charnières de portes — jeu et fonctionnement', 'Fonctionnel'),
  ('carrosserie_alignements_peinture', 32, 'Arrêts de portes (butées)', 'Fonctionnel'),
  ('carrosserie_alignements_peinture', 33, 'Vérin de capot', 'Fonctionnel'),
  ('carrosserie_alignements_peinture', 34, 'Vérin(s) de coffre/hayon', 'Fonctionnel'),
  ('carrosserie_alignements_peinture', 35, 'État ouvrants (jeu, alignement)', 'Visuel'),
  ('carrosserie_alignements_peinture', 36, 'Protections plastiques bas de caisse', 'Visuel'),
  ('carrosserie_alignements_peinture', 37, 'Bavettes de passages de roues', 'Visuel'),

  -- 4. Vitrage, optiques & joints (25)
  ('vitrage_optiques_joints', 1, 'Pare-brise — absence impact/fissure zone de vision', 'Visuel'),
  ('vitrage_optiques_joints', 2, 'Lunette arrière — filaments dégivrage', 'Visuel'),
  ('vitrage_optiques_joints', 3, 'Vitre latérale AV Gauche — état + marquage VIN', 'Visuel'),
  ('vitrage_optiques_joints', 4, 'Vitre latérale AV Droite', 'Visuel'),
  ('vitrage_optiques_joints', 5, 'Vitre latérale AR Gauche', 'Visuel'),
  ('vitrage_optiques_joints', 6, 'Vitre latérale AR Droite', 'Visuel'),
  ('vitrage_optiques_joints', 7, 'Phare AV Gauche — transparence, impact, eau', 'Visuel'),
  ('vitrage_optiques_joints', 8, 'Phare AV Droit', 'Visuel'),
  ('vitrage_optiques_joints', 9, 'Feu AR Gauche — plastique, infiltration', 'Visuel'),
  ('vitrage_optiques_joints', 10, 'Feu AR Droit', 'Visuel'),
  ('vitrage_optiques_joints', 11, 'Rétroviseur extérieur Gauche — coque, miroir', 'Visuel'),
  ('vitrage_optiques_joints', 12, 'Rétroviseur extérieur Droit', 'Visuel'),
  ('vitrage_optiques_joints', 13, 'Joint étanchéité porte AV Gauche', 'Visuel/tactile'),
  ('vitrage_optiques_joints', 14, 'Joint étanchéité porte AV Droite', 'Visuel/tactile'),
  ('vitrage_optiques_joints', 15, 'Joint étanchéité porte AR Gauche', 'Visuel/tactile'),
  ('vitrage_optiques_joints', 16, 'Joint étanchéité porte AR Droite', 'Visuel/tactile'),
  ('vitrage_optiques_joints', 17, 'Joint étanchéité coffre', 'Visuel/tactile'),
  ('vitrage_optiques_joints', 18, 'Joint étanchéité capot', 'Visuel/tactile'),
  ('vitrage_optiques_joints', 19, 'Joint coffre', 'Visuel/tactile'),
  ('vitrage_optiques_joints', 20, 'Joint capot', 'Visuel/tactile'),
  ('vitrage_optiques_joints', 21, 'Balai essuie-glace AV Gauche', 'Visuel'),
  ('vitrage_optiques_joints', 22, 'Balai essuie-glace AV Droit', 'Visuel'),
  ('vitrage_optiques_joints', 23, 'Balai essuie-glace AR', 'Visuel'),
  ('vitrage_optiques_joints', 24, 'Toit ouvrant/panoramique — vitre, déflecteur, joints', 'Visuel/fonctionnel'),
  ('vitrage_optiques_joints', 25, 'Plaques immatriculation — état, lisibilité, fixation', 'Visuel'),

  -- 5. Éclairage & signalisation (test fonctionnel) (19)
  ('eclairage_signalisation', 1, 'Feux de jour LED Gauche', 'Fonctionnel'),
  ('eclairage_signalisation', 2, 'Feux de jour LED Droit', 'Fonctionnel'),
  ('eclairage_signalisation', 3, 'Feux de croisement Gauche', 'Fonctionnel'),
  ('eclairage_signalisation', 4, 'Feux de croisement Droit', 'Fonctionnel'),
  ('eclairage_signalisation', 5, 'Feux de route Gauche', 'Fonctionnel'),
  ('eclairage_signalisation', 6, 'Feux de route Droit', 'Fonctionnel'),
  ('eclairage_signalisation', 7, 'Clignotant + répétiteur AV Gauche', 'Fonctionnel'),
  ('eclairage_signalisation', 8, 'Clignotant + répétiteur AV Droit', 'Fonctionnel'),
  ('eclairage_signalisation', 9, 'Répétiteurs rétroviseurs', 'Fonctionnel'),
  ('eclairage_signalisation', 10, 'Clignotant AR Gauche/Droit', 'Fonctionnel'),
  ('eclairage_signalisation', 11, 'Feux de détresse', 'Fonctionnel'),
  ('eclairage_signalisation', 12, 'Feu stop Gauche', 'Fonctionnel'),
  ('eclairage_signalisation', 13, 'Feu stop Droit', 'Fonctionnel'),
  ('eclairage_signalisation', 14, '3ème feu stop central', 'Fonctionnel'),
  ('eclairage_signalisation', 15, 'Feux de recul', 'Fonctionnel'),
  ('eclairage_signalisation', 16, 'Feux antibrouillard AV', 'Fonctionnel'),
  ('eclairage_signalisation', 17, 'Feux antibrouillard AR', 'Fonctionnel'),
  ('eclairage_signalisation', 18, 'Éclairage de plaque', 'Fonctionnel'),
  ('eclairage_signalisation', 19, 'Réglage hauteur des phares', 'Fonctionnel'),

  -- 6. Habitacle, garnitures & confort (35)
  ('habitacle_garnitures_confort', 1, 'Siège AV Gauche — tissu/cuir, bourrelet, réglages', 'Visuel/fonctionnel'),
  ('habitacle_garnitures_confort', 2, 'Siège AV Droit', 'Visuel/fonctionnel'),
  ('habitacle_garnitures_confort', 3, 'Réglages électriques/manuels sièges AV (mémoire, lombaires)', 'Fonctionnel'),
  ('habitacle_garnitures_confort', 4, 'Banquette AR — assise, rabattement, Isofix', 'Visuel/fonctionnel'),
  ('habitacle_garnitures_confort', 5, 'Ceinture AV Gauche — déroulement, verrouillage, prétensionneur', 'Fonctionnel'),
  ('habitacle_garnitures_confort', 6, 'Ceinture AV Droite — idem', 'Fonctionnel'),
  ('habitacle_garnitures_confort', 7, 'Ceinture AR Gauche — idem', 'Fonctionnel'),
  ('habitacle_garnitures_confort', 8, 'Ceinture AR Centre — idem', 'Fonctionnel'),
  ('habitacle_garnitures_confort', 9, 'Ceinture AR Droite — idem + voyants d''oubli', 'Fonctionnel'),
  ('habitacle_garnitures_confort', 10, 'Panneaux portes & vide-poches AV Gauche', 'Visuel'),
  ('habitacle_garnitures_confort', 11, 'Panneaux portes AV Droit', 'Visuel'),
  ('habitacle_garnitures_confort', 12, 'Panneaux portes AR Gauche', 'Visuel'),
  ('habitacle_garnitures_confort', 13, 'Panneaux portes AR Droit', 'Visuel'),
  ('habitacle_garnitures_confort', 14, 'Ciel de toit — décollement, taches, brûlure', 'Visuel'),
  ('habitacle_garnitures_confort', 15, 'Tapis & moquettes — usure générale', 'Visuel'),
  ('habitacle_garnitures_confort', 16, 'Tapis & moquettes — absence d''humidité au sol', 'Visuel/tactile'),
  ('habitacle_garnitures_confort', 17, 'Console centrale & accoudoir', 'Visuel'),
  ('habitacle_garnitures_confort', 18, 'Volant — usure cuir/plastique vs kilométrage', 'Visuel'),
  ('habitacle_garnitures_confort', 19, 'Pommeau de vitesse — usure vs kilométrage', 'Visuel'),
  ('habitacle_garnitures_confort', 20, 'Boîte à gants — ouverture, fermeture, frein de porte', 'Fonctionnel'),
  ('habitacle_garnitures_confort', 21, 'Boîte à gants — éclairage intérieur', 'Fonctionnel'),
  ('habitacle_garnitures_confort', 22, 'Buse d''aération centrale gauche — orientation, molette', 'Fonctionnel'),
  ('habitacle_garnitures_confort', 23, 'Buse d''aération centrale droite', 'Fonctionnel'),
  ('habitacle_garnitures_confort', 24, 'Buse d''aération latérale gauche', 'Fonctionnel'),
  ('habitacle_garnitures_confort', 25, 'Buse d''aération latérale droite', 'Fonctionnel'),
  ('habitacle_garnitures_confort', 26, 'Buses d''aération AR gauche', 'Fonctionnel'),
  ('habitacle_garnitures_confort', 27, 'Buses d''aération AR droite', 'Fonctionnel'),
  ('habitacle_garnitures_confort', 28, 'Plage arrière / cache-bagages', 'Visuel'),
  ('habitacle_garnitures_confort', 29, 'Fond de coffre — état du tapis', 'Visuel'),
  ('habitacle_garnitures_confort', 30, 'Fond de coffre — absence de rouille sous la galette', 'Visuel'),
  ('habitacle_garnitures_confort', 31, 'Odeurs habitacle', 'Sensoriel'),
  ('habitacle_garnitures_confort', 32, 'Plafonnier avant', 'Fonctionnel'),
  ('habitacle_garnitures_confort', 33, 'Plafonnier arrière', 'Fonctionnel'),
  ('habitacle_garnitures_confort', 34, 'Liseuses', 'Fonctionnel'),
  ('habitacle_garnitures_confort', 35, 'Éclairage de pieds/ambiance', 'Fonctionnel'),

  -- 7. Équipements électroniques & aides conduite (26)
  ('equipements_electroniques_aides', 1, 'Lève-vitre électrique AV Gauche', 'Fonctionnel'),
  ('equipements_electroniques_aides', 2, 'Lève-vitre électrique AV Droit', 'Fonctionnel'),
  ('equipements_electroniques_aides', 3, 'Lève-vitre électrique AR Gauche', 'Fonctionnel'),
  ('equipements_electroniques_aides', 4, 'Lève-vitre électrique AR Droit', 'Fonctionnel'),
  ('equipements_electroniques_aides', 5, 'Rétroviseurs électriques — réglage des miroirs', 'Fonctionnel'),
  ('equipements_electroniques_aides', 6, 'Rétroviseurs électriques — rabattement électrique', 'Fonctionnel'),
  ('equipements_electroniques_aides', 7, 'Rétroviseur intérieur — anti-éblouissement', 'Fonctionnel'),
  ('equipements_electroniques_aides', 8, 'Verrouillage centralisé — bouton intérieur', 'Fonctionnel'),
  ('equipements_electroniques_aides', 9, 'Verrouillage centralisé — fermeture auto en roulant', 'Fonctionnel'),
  ('equipements_electroniques_aides', 10, 'Trappe à carburant — ouverture électrique', 'Fonctionnel'),
  ('equipements_electroniques_aides', 11, 'Climatisation — production de froid rapide', 'Fonctionnel'),
  ('equipements_electroniques_aides', 12, 'Chauffage — montée en température', 'Fonctionnel'),
  ('equipements_electroniques_aides', 13, 'Ventilation — débit maximal', 'Fonctionnel'),
  ('equipements_electroniques_aides', 14, 'Dégivrage lunette AR / pare-brise', 'Fonctionnel'),
  ('equipements_electroniques_aides', 15, 'Système audio — balance AV/AR, Gauche/Droite', 'Fonctionnel'),
  ('equipements_electroniques_aides', 16, 'Système audio — clarté, absence de grésillement', 'Fonctionnel'),
  ('equipements_electroniques_aides', 17, 'Écran multimédia — réactivité tactile', 'Fonctionnel'),
  ('equipements_electroniques_aides', 18, 'Écran multimédia — affichage GPS/carte', 'Fonctionnel'),
  ('equipements_electroniques_aides', 19, 'Écran multimédia — connexion Bluetooth', 'Fonctionnel'),
  ('equipements_electroniques_aides', 20, 'Commandes au volant (volume, régulateur, vocal)', 'Fonctionnel'),
  ('equipements_electroniques_aides', 21, 'Aide au stationnement — caméra de recul', 'Fonctionnel'),
  ('equipements_electroniques_aides', 22, 'Aide au stationnement — bips radars AV/AR', 'Fonctionnel'),
  ('equipements_electroniques_aides', 23, 'Klaxon', 'Fonctionnel'),
  ('equipements_electroniques_aides', 24, 'Prises de charge — 12V / allume-cigare', 'Fonctionnel'),
  ('equipements_electroniques_aides', 25, 'Prises de charge — USB', 'Fonctionnel'),
  ('equipements_electroniques_aides', 26, 'Système Stop & Start — bouton de désactivation', 'Fonctionnel'),

  -- 8. Baie moteur, fluides & batterie (15)
  ('baie_moteur_fluides_batterie', 1, 'Propreté baie moteur (absence nettoyage suspect)', 'Visuel'),
  ('baie_moteur_fluides_batterie', 2, 'Niveau huile moteur (jauge)', 'Visuel'),
  ('baie_moteur_fluides_batterie', 3, 'Aspect huile — couleur, fluidité', 'Visuel'),
  ('baie_moteur_fluides_batterie', 4, 'Bouchon huile — absence de ''mayonnaise''', 'Visuel'),
  ('baie_moteur_fluides_batterie', 5, 'Niveau liquide refroidissement', 'Visuel'),
  ('baie_moteur_fluides_batterie', 6, 'Aspect liquide refroidissement', 'Visuel'),
  ('baie_moteur_fluides_batterie', 7, 'Niveau liquide de frein', 'Visuel'),
  ('baie_moteur_fluides_batterie', 8, 'Niveau liquide lave-glace', 'Visuel'),
  ('baie_moteur_fluides_batterie', 9, 'Fuites — haut moteur', 'Visuel'),
  ('baie_moteur_fluides_batterie', 10, 'Fuites — sous le bloc', 'Visuel'),
  ('baie_moteur_fluides_batterie', 11, 'Courroie accessoires — état gomme', 'Visuel'),
  ('baie_moteur_fluides_batterie', 12, 'Batterie — fixation', 'Visuel'),
  ('baie_moteur_fluides_batterie', 13, 'Batterie — absence sulfate cosses', 'Visuel'),
  ('baie_moteur_fluides_batterie', 14, 'Durites — emboîtement', 'Visuel'),
  ('baie_moteur_fluides_batterie', 15, 'Câblages — absence frottement/morsure', 'Visuel'),

  -- 9. Freinage, châssis & dessous de caisse (10)
  ('freinage_chassis_dessous', 1, 'Épaisseur plaquettes AV (à travers jante)', 'Visuel'),
  ('freinage_chassis_dessous', 2, 'Épaisseur plaquettes AR', 'Visuel'),
  ('freinage_chassis_dessous', 3, 'État disques AV — croc, rayures, rouille', 'Visuel'),
  ('freinage_chassis_dessous', 4, 'État disques AR', 'Visuel'),
  ('freinage_chassis_dessous', 5, 'Flexibles de frein — état caoutchoucs', 'Visuel'),
  ('freinage_chassis_dessous', 6, 'Dessous de caisse — déformation zones de cric', 'Visuel'),
  ('freinage_chassis_dessous', 7, 'Ligne d''échappement — rouille perforante', 'Visuel'),
  ('freinage_chassis_dessous', 8, 'Protections sous moteur — carters plastiques', 'Visuel'),
  ('freinage_chassis_dessous', 9, 'Soufflets cardan/rotules Gauche — graisse projetée', 'Visuel'),
  ('freinage_chassis_dessous', 10, 'Soufflets cardan/rotules Droit', 'Visuel'),

  -- 10. Essai routier dynamique (32)
  ('essai_routier_dynamique', 1, 'Voyants tableau de bord au démarrage — ABS', 'Fonctionnel'),
  ('essai_routier_dynamique', 2, 'Voyants — Airbag', 'Fonctionnel'),
  ('essai_routier_dynamique', 3, 'Voyants — Moteur, extinction totale', 'Fonctionnel'),
  ('essai_routier_dynamique', 4, 'Démarrage à froid — franc, sans broutage', 'Essai routier'),
  ('essai_routier_dynamique', 5, 'Bruits moteur au ralenti — claquement', 'Essai routier'),
  ('essai_routier_dynamique', 6, 'Bruits moteur — sifflement', 'Essai routier'),
  ('essai_routier_dynamique', 7, 'Fumée échappement — bleue (huile)', 'Essai routier'),
  ('essai_routier_dynamique', 8, 'Fumée échappement — blanche/noire', 'Essai routier'),
  ('essai_routier_dynamique', 9, 'Passage vitesses — guidage boîte manuelle', 'Essai routier'),
  ('essai_routier_dynamique', 10, 'Passage vitesses — fluidité boîte auto', 'Essai routier'),
  ('essai_routier_dynamique', 11, 'Embrayage — point de patinage', 'Essai routier'),
  ('essai_routier_dynamique', 12, 'Montée en régime — accélération', 'Essai routier'),
  ('essai_routier_dynamique', 13, 'Comportement turbo — déclenchement, sifflement', 'Essai routier'),
  ('essai_routier_dynamique', 14, 'Tenue de cap ligne droite — accélération', 'Essai routier'),
  ('essai_routier_dynamique', 15, 'Tenue de cap — freinage', 'Essai routier'),
  ('essai_routier_dynamique', 16, 'Freinage appuyé — pédale, vibration, déport', 'Essai routier'),
  ('essai_routier_dynamique', 17, 'Freinage — droiture', 'Essai routier'),
  ('essai_routier_dynamique', 18, 'Vibrations volant à 90 km/h', 'Essai routier'),
  ('essai_routier_dynamique', 19, 'Vibrations volant à 120 km/h', 'Essai routier'),
  ('essai_routier_dynamique', 20, 'Bruits de roulement à 90 km/h', 'Essai routier'),
  ('essai_routier_dynamique', 21, 'Bruits de roulement à 120 km/h', 'Essai routier'),
  ('essai_routier_dynamique', 22, 'Suspensions — ralentisseurs (couinement/clac)', 'Essai routier'),
  ('essai_routier_dynamique', 23, 'Suspensions — rebonds multiples', 'Essai routier'),
  ('essai_routier_dynamique', 24, 'Direction — silence pompe/crémaillère Gauche', 'Essai routier'),
  ('essai_routier_dynamique', 25, 'Direction — silence pompe/crémaillère Droit', 'Essai routier'),
  ('essai_routier_dynamique', 26, 'Retour du volant au centre', 'Essai routier'),
  ('essai_routier_dynamique', 27, 'Température moteur — stabilisation 90°C', 'Essai routier'),
  ('essai_routier_dynamique', 28, 'Frein à main / électrique — retenue en pente', 'Essai routier'),
  ('essai_routier_dynamique', 29, 'Régulateur de vitesse — enclenchement', 'Essai routier'),
  ('essai_routier_dynamique', 30, 'Limiteur de vitesse — maintien', 'Essai routier'),
  ('essai_routier_dynamique', 31, 'Message d''erreur résiduel ordinateur de bord', 'Essai routier'),
  ('essai_routier_dynamique', 32, 'Bruits parasites habitacle en roulement', 'Essai routier')
) AS v(category_code, display_order, label, method)
JOIN public.checklist_categories c ON c.code = v.category_code
WHERE NOT EXISTS (
  SELECT 1 FROM public.checklist_points p
  WHERE p.category_id = c.id AND p.label = v.label
);

NOTIFY pgrst, 'reload schema';
-- Vérification + correctif RLS pour la checklist qualité.
-- À coller tel quel dans le SQL Editor Supabase et exécuter (Run).

select count(*) as total_points_avant from public.checklist_points;

drop policy if exists "checklist_categories_select" on public.checklist_categories;
create policy "checklist_categories_select" on public.checklist_categories
  for select using (true);

drop policy if exists "checklist_points_select" on public.checklist_points;
create policy "checklist_points_select" on public.checklist_points
  for select using (true);

drop policy if exists "mandat_checklist_responses_select" on public.mandat_checklist_responses;
create policy "mandat_checklist_responses_select" on public.mandat_checklist_responses
  for select using (true);

drop policy if exists "mandat_checklist_responses_insert" on public.mandat_checklist_responses;
create policy "mandat_checklist_responses_insert" on public.mandat_checklist_responses
  for insert with check (true);

drop policy if exists "mandat_checklist_responses_update" on public.mandat_checklist_responses;
create policy "mandat_checklist_responses_update" on public.mandat_checklist_responses
  for update using (true) with check (true);

select count(*) as total_points_apres from public.checklist_points;

notify pgrst, 'reload schema';
