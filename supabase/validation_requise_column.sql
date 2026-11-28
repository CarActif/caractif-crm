-- Colonne validation_requise sur mandats (commission hors barème)
ALTER TABLE mandats
  ADD COLUMN IF NOT EXISTS validation_requise boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN mandats.validation_requise IS
  'true lorsque commission_ttc diffère du barème forfaitaire (prix net vendeur)';
