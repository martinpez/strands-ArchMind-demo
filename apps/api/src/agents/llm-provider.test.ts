import { describe, it, expect } from 'vitest';
import { buildHeaders } from './llm-provider';

describe('buildHeaders', () => {
  it('no envía Authorization cuando no hay clave (LM Studio local)', () => {
    const headers = buildHeaders('http://localhost:1234/v1');

    expect(headers.Authorization).toBeUndefined();
    expect(headers['x-opencode-session']).toBeUndefined();
  });

  it('envía la clave como Bearer', () => {
    const headers = buildHeaders('http://localhost:1234/v1', 'secreto');

    expect(headers.Authorization).toBe('Bearer secreto');
  });

  it('agrega User-Agent y sesión para el gateway de OpenCode', () => {
    const headers = buildHeaders('https://opencode.ai/inference/go/v1', 'secreto', 'sesion-1');

    expect(headers['User-Agent']).toBe('opencode/1.0');
    expect(headers['x-opencode-session']).toBe('sesion-1');
    expect(headers.Authorization).toBe('Bearer secreto');
  });

  it('no trata como OpenCode a un host que solo contiene el nombre', () => {
    const headers = buildHeaders('https://opencode.ai.example.com/v1');

    expect(headers['x-opencode-session']).toBeUndefined();
  });
});
