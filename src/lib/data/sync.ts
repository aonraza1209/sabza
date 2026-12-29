// One synced, offline-first collection per table: read and written locally, then sent to Supabase.
import type { Observable } from '@legendapp/state';
import { observable, syncState } from '@legendapp/state';
import { createRevertChanges } from '@legendapp/state/sync';
import { syncedCrud } from '@legendapp/state/sync-plugins/crud';
import type { ObservablePersistPlugin } from '@legendapp/state/sync';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { TableName, Tables } from './rows';

/** A save the server refused for good. The local change is undone and the person is told. */
export class SaveRefusedError extends Error {
  constructor(
    readonly table: TableName,
    message: string,
  ) {
    super(message);
    this.name = 'SaveRefusedError';
  }
}

/**
 * Lists are kept on the device as text. The library compares and merges lists item by item, so a
 * shorter list could be left unsent, or keep its old end. The same goes for the parts of an answer.
 */
const LIST_COLUMNS = ['active_months', 'answer'] as const;
const eachList = <R extends object>(row: R, change: (value: unknown) => unknown): R => {
  const out = { ...row } as Record<string, unknown>;
  for (const key of LIST_COLUMNS) if (key in out) out[key] = change(out[key]);
  return out as R;
};
export const packLists = <R extends object>(row: R): R =>
  eachList(row, (v) => (v !== null && typeof v === 'object' ? JSON.stringify(v) : v));
/** Also takes rows saved on the device before lists were packed. */
export const unpackLists = <R extends object>(row: R): R =>
  eachList(row, (v) => (typeof v === 'string' ? JSON.parse(v) : v));

interface Result {
  data: unknown;
  error: { message: string; code?: string } | null;
  status: number;
}

/**
 * Worth trying again: no connection (status 0), signed-out or expired session, too many requests,
 * or a server fault. Browsers word "offline" differently, so never test the message.
 */
export function isTemporary(status: number): boolean {
  return status === 0 || status === 401 || status === 408 || status === 429 || status >= 500;
}

/**
 * The app can be published before its database update, so a new column or table may not be there
 * yet. The first two codes come from Supabase's API, the others from the database itself.
 */
const NOT_THERE_YET = ['PGRST204', 'PGRST205', '42703', '42P01'];
export const isBehind = (code: string | undefined): boolean =>
  code !== undefined && NOT_THERE_YET.includes(code);

export interface CollectionOptions {
  client: SupabaseClient;
  orgId: string;
  persistPlugin: ObservablePersistPlugin;
  onRefused: (error: SaveRefusedError) => void;
  retryDelayMs?: number | undefined;
}

type ParentState = 'saved' | 'waiting' | 'missing';

export type Collection<T extends TableName> = Observable<Record<string, Tables[T]>>;

const PAGE = 1000;

/**
 * `parents` tells whether the rows a new row points at are on the server yet. Tables are sent
 * separately, so without it a care plan could arrive before its plant and be refused.
 */
export function collection<T extends TableName>(
  table: T,
  options: CollectionOptions,
  parents: (row: Tables[T]) => ParentState = () => 'saved',
) {
  type Row = Tables[T];
  const { client, orgId, persistPlugin, onRefused, retryDelayMs = 1000 } = options;

  const waitForParents = async (row: Tables[T]) => {
    while (parents(row) === 'waiting') await new Promise((r) => setTimeout(r, 50));
    return parents(row);
  };

  /**
   * The library names only the last field changed in a row, but one save can hold several. Without
   * the others, a refused save is only partly undone, and a saved one still looks unsent.
   */
  const sentParts = (id: string, sent: Partial<Row>) => {
    const pending = syncState(rows).getPendingChanges() ?? {};
    return Object.entries(sent).flatMap(([field, valueAtPath]) => {
      const pathStr = `${id}/${field}`;
      const waiting = pending[pathStr] as { p: unknown; t: string[] } | undefined;
      if (!waiting) return [];
      return [{ path: [id, field], pathStr, pathTypes: waiting.t, prevAtPath: waiting.p, valueAtPath }]; // prettier-ignore
    });
  };

  /** Returns the saved row, throws to retry, or undoes the change if the server said no. */
  const saved = (
    res: Result,
    params: any,
    parts: ReturnType<typeof sentParts> = [],
  ): Row | undefined => {
    const row = (res.data as Row[] | null)?.[0];
    const settle = () => {
      if (parts.length) params.update({ value: {}, mode: 'merge', changes: parts });
    };
    if (!res.error && row) {
      settle();
      return packLists(row);
    }
    // A row that access rules hide comes back as "nothing updated", not as an error.
    const error = res.error ?? { message: 'Nothing was saved' };
    if (res.error && (isTemporary(res.status) || isBehind(res.error.code)))
      throw new Error(error.message);
    // Not params.onError: the library throws from it, which would retry a refused save for ever.
    createRevertChanges(params.value$, [...params.changes, ...parts])();
    settle();
    onRefused(new SaveRefusedError(table, error.message));
    return undefined;
  };

  const rows: Collection<T> = observable(
    syncedCrud<Row, Row>({
      as: 'object',
      mode: 'assign',
      fieldId: 'id',
      fieldCreatedAt: 'created_at',
      fieldUpdatedAt: 'updated_at',
      changesSince: 'last-sync',
      updatePartial: true,
      initial: {},
      retry: { infinite: true, delay: retryDelayMs, backoff: 'exponential', maxDelay: 30_000 },
      persist: { name: table, plugin: persistPlugin, retrySync: true },
      // Soft-deleted rows are fetched too, so a delete on one device reaches the others.
      list: async ({ lastSync }) => {
        const found: Row[] = [];
        for (let from = 0; ; from += PAGE) {
          let query = client.from(table).select('*').eq('org_id', orgId);
          if (lastSync) query = query.gte('updated_at', new Date(lastSync).toISOString());
          const res = await query
            .order('updated_at')
            .order('id')
            .range(from, from + PAGE - 1);
          if (res.error) throw new Error(res.error.message);
          found.push(...(res.data as Row[]).map(packLists));
          if (res.data.length < PAGE) return found;
        }
      },
      // Upsert, so a retry after a lost reply doesn't fail with "already exists".
      create: async (input, params) => {
        const res: Result =
          (await waitForParents(input)) === 'missing'
            ? { data: null, error: { message: 'The plant was not saved' }, status: 409 }
            : await client
                .from(table)
                .upsert(unpackLists(input) as any)
                .select();
        return saved(res, params) as Row;
      },
      update: async (input, params) => {
        const { id, ...fields } = input as Row;
        // The library counts every list as changed. One the person changed is packed, so a real
        // list here is an old copy, and sending it could undo another device's change.
        for (const key of LIST_COLUMNS)
          if (typeof (fields as any)[key] === 'object') delete (fields as any)[key];
        // A change can point at a new row too, such as a fertiliser added a moment ago.
        const res: Result =
          (await waitForParents(fields as Tables[T])) === 'missing'
            ? { data: null, error: { message: 'What it points at was not saved' }, status: 409 }
            : await client
                .from(table)
                .update(unpackLists(fields) as any)
                .eq('id', id)
                .select();
        return saved(res, params, sentParts(id, fields as Partial<Row>)) as Row;
      },
    }) as any,
  ) as unknown as Collection<T>;
  return rows;
}
