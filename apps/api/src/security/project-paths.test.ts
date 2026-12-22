import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { checkProjectPath } from './project-paths';

let base: string;
let allowed: string;
let outside: string;
let previousEnv: string | undefined;

beforeEach(() => {
  base = fs.mkdtempSync(path.join(os.tmpdir(), 'archmind-paths-'));
  allowed = path.join(base, 'allowed');
  outside = path.join(base, 'outside');
  fs.mkdirSync(path.join(allowed, 'proyecto'), { recursive: true });
  fs.mkdirSync(outside, { recursive: true });
  fs.writeFileSync(path.join(allowed, 'archivo.txt'), 'x');
  previousEnv = process.env.ARCHMIND_ALLOWED_ROOTS;
  process.env.ARCHMIND_ALLOWED_ROOTS = allowed;
});

afterEach(() => {
  if (previousEnv === undefined) delete process.env.ARCHMIND_ALLOWED_ROOTS;
  else process.env.ARCHMIND_ALLOWED_ROOTS = previousEnv;
  fs.rmSync(base, { recursive: true, force: true });
});

describe('checkProjectPath', () => {
  it('acepta un directorio dentro de la raíz autorizada', () => {
    expect(checkProjectPath(path.join(allowed, 'proyecto'))).toBeNull();
  });

  it('acepta la propia raíz autorizada', () => {
    expect(checkProjectPath(allowed)).toBeNull();
  });

  it('rechaza un ".." que sale de la raíz autorizada', () => {
    const escaping = path.join(allowed, '..', 'outside');

    expect(checkProjectPath(escaping)).toEqual(expect.objectContaining({ status: 403 }));
  });

  it('rechaza un enlace simbólico dentro de la raíz que apunta fuera', () => {
    const link = path.join(allowed, 'enlace');
    fs.symlinkSync(outside, link);

    expect(checkProjectPath(link)).toEqual(expect.objectContaining({ status: 403 }));
  });

  it('rechaza una ruta que no existe con 404', () => {
    expect(checkProjectPath(path.join(allowed, 'no-existe'))).toEqual(expect.objectContaining({ status: 404 }));
  });

  it('rechaza un archivo con 400', () => {
    expect(checkProjectPath(path.join(allowed, 'archivo.txt'))).toEqual(expect.objectContaining({ status: 400 }));
  });

  it('rechaza una ruta vacía o que no es texto con 400', () => {
    expect(checkProjectPath(undefined)).toEqual(expect.objectContaining({ status: 400 }));
    expect(checkProjectPath('')).toEqual(expect.objectContaining({ status: 400 }));
    expect(checkProjectPath(42)).toEqual(expect.objectContaining({ status: 400 }));
  });

  it('acepta varias raíces separadas por el separador del sistema', () => {
    process.env.ARCHMIND_ALLOWED_ROOTS = [allowed, outside].join(path.delimiter);

    expect(checkProjectPath(outside)).toBeNull();
  });

  it('usa el directorio personal como raíz por defecto', () => {
    delete process.env.ARCHMIND_ALLOWED_ROOTS;

    expect(checkProjectPath(allowed)).toEqual(expect.objectContaining({ status: 403 }));
    expect(checkProjectPath('/etc')).toEqual(expect.objectContaining({ status: 403 }));
  });
});
