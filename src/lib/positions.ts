import { generateKeyBetween, generateNKeysBetween } from 'fractional-indexing';

// Port von ../Webanwendung/src/server/positions.ts: gleiche Library, gleiche Schlüssel wie im Web.
// Die Spalten `position` sind `text collate "C"`, deshalb immer byteweise vergleichen (`<`), nie `localeCompare`.

/** Postgres: Unique-Index verletzt, hier eine doppelte Position durch gleichzeitiges Anlegen oder Verschieben. */
export const UNIQUE_VIOLATION = '23505';

type Sibling = { id: string; position: string };

/** Schlüssel hinter dem letzten vorhandenen Eintrag. */
export function keyAtEnd(lastPosition: string | null): string {
  return generateKeyBetween(lastPosition, null);
}

/** `count` aufsteigende Schlüssel hinter dem letzten vorhandenen Eintrag. */
export function keysAtEnd(lastPosition: string | null, count: number): string[] {
  return generateNKeysBetween(lastPosition, null, count);
}

/**
 * Schlüssel für einen Eintrag direkt hinter `prevId` bzw. direkt vor `nextId`.
 * `siblings` sind die übrigen Einträge des Bereichs, sortiert, ohne den bewegten Eintrag.
 * Fehlen die genannten Nachbarn, landet der Eintrag oben (nur `nextId` gegeben) bzw. am Ende.
 */
export function keyForPlacement(siblings: Sibling[], prevId: string | null, nextId: string | null): string {
  const prevIndex = prevId ? siblings.findIndex((item) => item.id === prevId) : -1;
  if (prevIndex >= 0) {
    return generateKeyBetween(siblings[prevIndex].position, siblings[prevIndex + 1]?.position ?? null);
  }

  const nextIndex = nextId ? siblings.findIndex((item) => item.id === nextId) : -1;
  if (nextIndex >= 0) {
    return generateKeyBetween(siblings[nextIndex - 1]?.position ?? null, siblings[nextIndex].position);
  }

  if (!prevId && nextId) return generateKeyBetween(null, siblings[0]?.position ?? null);

  return keyAtEnd(siblings.at(-1)?.position ?? null);
}

/** Byteweiser Vergleich wie `collate "C"`. Für `Array.prototype.sort` (stabil, Tie-Breaker der DB bleiben erhalten). */
export function comparePositions(a: { position: string }, b: { position: string }): number {
  if (a.position < b.position) return -1;
  if (a.position > b.position) return 1;
  return 0;
}
