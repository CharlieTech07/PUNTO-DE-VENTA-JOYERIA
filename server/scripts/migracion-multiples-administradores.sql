-- Permite tener más de una cuenta de Administrador global.
-- La restricción anterior estaba en este índice parcial, no en la ruta de alta.
DROP INDEX IF EXISTS public.uq_solo_un_administrador;
