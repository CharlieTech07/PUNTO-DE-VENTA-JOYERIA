// server/src/services/idioma.service.ts
// El idioma que cada usuario elige en Opciones se guarda en su cuenta (columna usuarios.idioma,
// server/scripts/migracion-idioma-usuario.sql). Así, al volver a entrar le sale en su idioma
// aunque haya cerrado sesión, otro usuario lo haya cambiado o entre desde otra computadora.
import { db } from '../db.js';

export type Idioma = 'es' | 'en';

export const esIdioma = (valor: unknown): valor is Idioma => valor === 'es' || valor === 'en';

export async function idiomaDeUsuario(idUsuario: number | string): Promise<Idioma | null> {
  const { rows } = await db.query('SELECT idioma FROM usuarios WHERE id = $1', [idUsuario]);
  return esIdioma(rows[0]?.idioma) ? rows[0].idioma : null;
}

// Devuelve false si el usuario ya no existe
export async function guardarIdioma(idUsuario: number | string, idioma: Idioma): Promise<boolean> {
  const { rowCount } = await db.query('UPDATE usuarios SET idioma = $2 WHERE id = $1', [idUsuario, idioma]);
  return (rowCount ?? 0) > 0;
}
