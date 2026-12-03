-- server/scripts/migracion-idioma-usuario.sql
-- Guarda en la cuenta de cada usuario el idioma que eligió en Opciones > Idioma, para que
-- al volver a entrar le salga en su idioma aunque haya cerrado sesión, otro usuario lo haya
-- cambiado en la misma computadora o entre desde otra. Si nunca lo elige: español.
-- Se puede correr más de una vez sin error. Correr en pgAdmin conectado a pos_olimpo.
BEGIN;

ALTER TABLE public.usuarios ADD COLUMN IF NOT EXISTS idioma VARCHAR(2) NOT NULL DEFAULT 'es';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'usuarios_idioma_valido' AND conrelid = 'public.usuarios'::regclass
  ) THEN
    ALTER TABLE public.usuarios
      ADD CONSTRAINT usuarios_idioma_valido CHECK (idioma IN ('es', 'en'));
  END IF;
END $$;

COMMIT;

-- Para comprobar: todos deben salir con 'es' (o el que ya hayan elegido)
SELECT nombre_usuario, idioma FROM public.usuarios ORDER BY id;
