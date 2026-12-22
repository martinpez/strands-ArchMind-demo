/**
 * Envía un POST y lee la respuesta como Server-Sent Events.
 * Cada `data: {...}` se entrega ya parseado a onEvent; `[DONE]` termina el stream.
 */
export async function postSse<T>(
  url: string,
  body: unknown,
  onEvent: (event: T) => void
): Promise<void> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!res.ok || !res.body) {
    const error = await res.json().catch(() => ({}));
    throw new Error((error as { error?: string }).error ?? `HTTP ${res.status}`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const parts = buffer.split('\n\n');
    buffer = parts.pop() ?? '';

    for (const part of parts) {
      const line = part.trim();
      if (!line.startsWith('data: ')) continue;
      const data = line.slice(6);
      if (data === '[DONE]') return;
      try {
        onEvent(JSON.parse(data) as T);
      } catch {
        // Evento mal formado: se ignora
      }
    }
  }
}
