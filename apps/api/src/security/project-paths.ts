import fs from 'fs';
import os from 'os';
import path from 'path';

/**
 * Validación de rutas de proyecto (E9 · 9.1).
 *
 * Solo se leen directorios dentro de las raíces autorizadas. Por defecto la raíz es
 * el directorio personal del usuario; se puede cambiar con ARCHMIND_ALLOWED_ROOTS
 * (rutas separadas por el separador de rutas del sistema, ':' en Linux/macOS, ';' en Windows).
 * La ruta se resuelve con realpath, así que los ".." y los enlaces simbólicos que salen
 * de la raíz quedan fuera.
 */

export interface PathCheckError {
  status: number;
  error: string;
}

export function allowedRoots(): string[] {
  const configured = process.env.ARCHMIND_ALLOWED_ROOTS?.split(path.delimiter).map((p) => p.trim()).filter(Boolean);
  const roots = configured && configured.length > 0 ? configured : [os.homedir()];
  return roots.map((root) => realOrResolved(root));
}

function realOrResolved(p: string): string {
  try {
    return fs.realpathSync(p);
  } catch {
    return path.resolve(p);
  }
}

function isInside(child: string, parent: string): boolean {
  const rel = path.relative(parent, child);
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
}

/** Devuelve null si la ruta es un directorio autorizado; si no, el error HTTP a devolver. */
export function checkProjectPath(projectPath: unknown): PathCheckError | null {
  if (!projectPath || typeof projectPath !== 'string') {
    return { status: 400, error: 'projectPath es requerido' };
  }

  let real: string;
  try {
    real = fs.realpathSync(projectPath);
  } catch {
    return { status: 404, error: 'La ruta del proyecto no existe' };
  }

  if (!fs.statSync(real).isDirectory()) {
    return { status: 400, error: 'projectPath debe ser un directorio' };
  }

  if (!allowedRoots().some((root) => isInside(real, root))) {
    return {
      status: 403,
      error: 'La ruta está fuera de los directorios autorizados. Configura ARCHMIND_ALLOWED_ROOTS si es necesario.',
    };
  }

  return null;
}
