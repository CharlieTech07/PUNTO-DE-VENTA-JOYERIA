-- Permite asignar más de un Gerente a una misma sucursal.
-- La restricción anterior estaba en este índice parcial de usuarios.
DROP INDEX IF EXISTS public.uq_un_gerente_por_sucursal;
