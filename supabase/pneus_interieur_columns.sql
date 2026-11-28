-- Ajoute l'usure interieure (parallelisme) des pneus, en plus de l'usure
-- exterieure deja stockee dans pneu_av_g / pneu_av_d / pneu_ar_g / pneu_ar_d.
ALTER TABLE public.mandats
  ADD COLUMN IF NOT EXISTS pneu_av_g_int integer,
  ADD COLUMN IF NOT EXISTS pneu_av_d_int integer,
  ADD COLUMN IF NOT EXISTS pneu_ar_g_int integer,
  ADD COLUMN IF NOT EXISTS pneu_ar_d_int integer;

NOTIFY pgrst, 'reload schema';
