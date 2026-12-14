export type NdjsonParseError = { type: 'parse-error' };

/**
 * Liest einen NDJSON-Stream (eine JSON-Zeile pro Ereignis) und liefert jedes Objekt, sobald seine Zeile vollständig ist.
 * Chunk-Grenzen dürfen mitten in einer Zeile oder in einem UTF-8-Zeichen liegen (`TextDecoder` mit `stream: true`).
 * Leere Zeilen werden übersprungen. Eine unlesbare Zeile liefert einmal `{ type: 'parse-error' }` und beendet das Lesen.
 * Ein Abbruch (AbortController) lässt `read()` werfen; der Fehler geht an den Aufrufer.
 */
export async function* readNdjson(body: ReadableStream<Uint8Array>): AsyncGenerator<unknown> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  const parse = (line: string): { ok: true; value: unknown } | { ok: false } => {
    try {
      return { ok: true, value: JSON.parse(line) };
    } catch {
      return { ok: false };
    }
  };

  try {
    while (true) {
      const { value, done } = await reader.read();
      buffer += done ? decoder.decode() : decoder.decode(value, { stream: true });

      let newline = buffer.indexOf('\n');
      while (newline >= 0) {
        const line = buffer.slice(0, newline).trim();
        buffer = buffer.slice(newline + 1);
        if (line) {
          const parsed = parse(line);
          if (!parsed.ok) {
            yield { type: 'parse-error' } satisfies NdjsonParseError;
            return;
          }
          yield parsed.value;
        }
        newline = buffer.indexOf('\n');
      }

      if (done) {
        // Letzte Zeile ohne abschließendes \n.
        const rest = buffer.trim();
        if (rest) {
          const parsed = parse(rest);
          yield parsed.ok ? parsed.value : ({ type: 'parse-error' } satisfies NdjsonParseError);
        }
        return;
      }
    }
  } finally {
    reader.releaseLock();
  }
}
