import type { Database } from './database.types';

type CardTable = Database['public']['Tables']['cards']['Row'];

export type BoardList = { id: string; title: string; position: string };

export type BoardCard = Pick<
  CardTable,
  'id' | 'list_id' | 'title' | 'position' | 'description' | 'due_date' | 'completed_at' | 'priority' | 'updated_at'
> & {
  /** Stabiler Listen-Key: bleibt beim Ersetzen einer Quick-Add-Temp-Card durch die Server-Row gleich (kein Springen). */
  clientKey?: string;
};

export type Row =
  | { kind: 'header'; key: string; list: BoardList; count: number }
  | { kind: 'card'; key: string; card: BoardCard }
  | { kind: 'quick-add'; key: string; listId: string };

/** Flache Liste für die ReorderableList: je List Header, Cards, Quick-Add. */
export function buildRows(lists: BoardList[], cardsByList: (listId: string) => BoardCard[]): Row[] {
  const rows: Row[] = [];
  for (const list of lists) {
    const cards = cardsByList(list.id);
    rows.push({ kind: 'header', key: `header-${list.id}`, list, count: cards.length });
    for (const card of cards) rows.push({ kind: 'card', key: card.clientKey ?? card.id, card });
    rows.push({ kind: 'quick-add', key: `quick-add-${list.id}`, listId: list.id });
  }
  return rows;
}

export type DropTarget = { cardId: string; listId: string; prevId: string | null; nextId: string | null };

/**
 * Wertet einen Drop aus: `from`/`to` wie im `onReorder`-Event (Index vor bzw. nach dem Verschieben).
 * Ziel-List ist der nächste Header oberhalb, Nachbarn sind die Cards dieser List direkt davor bzw. danach.
 * Quick-Add-Zeilen zählen nicht: ein Drop unterhalb des Quick-Add landet am Ende der List.
 * `null`, wenn keine Card gezogen wurde oder der Drop oberhalb des ersten Headers liegt.
 */
export function resolveDrop(rows: Row[], from: number, to: number): DropTarget | null {
  const moved = rows[from];
  if (!moved || moved.kind !== 'card') return null;

  const next = [...rows];
  next.splice(to, 0, next.splice(from, 1)[0]);

  let headerIndex = to - 1;
  while (headerIndex >= 0 && next[headerIndex].kind !== 'header') headerIndex--;
  if (headerIndex < 0) return null;
  const header = next[headerIndex] as Extract<Row, { kind: 'header' }>;

  const sectionCards: BoardCard[] = [];
  for (let i = headerIndex + 1; i < next.length && next[i].kind !== 'header'; i++) {
    const row = next[i];
    if (row.kind === 'card') sectionCards.push(row.card);
  }

  const index = sectionCards.findIndex((card) => card.id === moved.card.id);
  return {
    cardId: moved.card.id,
    listId: header.list.id,
    prevId: sectionCards[index - 1]?.id ?? null,
    nextId: sectionCards[index + 1]?.id ?? null,
  };
}

/** Fälligkeitsdatum (`YYYY-MM-DD`, Typ `date`) als lokales Datum formatieren, ohne Zeitzonen-Verschiebung. */
export function formatDueDate(value: string): string {
  const [year, month, day] = value.split('-').map(Number);
  if (!year || !month || !day) return value;
  return new Date(year, month - 1, day).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' });
}
