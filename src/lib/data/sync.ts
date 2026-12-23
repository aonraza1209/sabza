// One synced, offline-first collection per table: read and written locally, then sent to Supabase.
import type { Observable } from '@legendapp/state';
import { observable } from '@legendapp/state';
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

interface Result {
  data: unknown;
  error: { message: string } | null;
  status: number;
}

/**
 * Worth trying again: no connection (status 0), signed-out or expired session, too many requests,
 * or a server fault. Browsers word "offline" differently, so never test the message.
 */
export function isTemporary(status: number): boolean {
  return status === 0 || status === 401 || status === 408 || status === 429 || status >= 500;
}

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

  /** Returns the saved row, throws to retry, or undoes the change if the server said no. */
  const saved = (res: Result, params: any): Row | undefined => {
    const row = (res.data as Row[] | null)?.[0];
    if (!res.error && row) return row;
    // A row that access rules hide comes back as "nothing updated", not as an error.
    const error = res.error ?? { message: 'Nothing was saved' };
    if (res.error && isTemporary(res.status)) throw new Error(error.message);
    // Not params.onError: the library throws from it, which would retry a refused save for ever.
    createRevertChanges(params.value$, params.changes)();
    onRefused(new SaveRefusedError(table, error.message));
    return undefined;
  };

  return observable(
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
        const rows: Row[] = [];
        for (let from = 0; ; from += PAGE) {
          let query = client.from(table).select('*').eq('org_id', orgId);
          if (lastSync) query = query.gte('updated_at', new Date(lastSync).toISOString());
          const res = await query
            .order('updated_at')
            .order('id')
            .range(from, from + PAGE - 1);
          if (res.error) throw new Error(res.error.message);
          rows.push(...(res.data as Row[]));
          if (res.data.length < PAGE) return rows;
        }
      },
      // Upsert, so a retry after a lost reply doesn't fail with "already exists".
      create: async (input, params) => {
        while (parents(input) === 'waiting') await new Promise((r) => setTimeout(r, 50));
        const res: Result =
          parents(input) === 'missing'
            ? { data: null, error: { message: 'The plant was not saved' }, status: 409 }
            : await client
                .from(table)
                .upsert(input as any)
                .select();
        return saved(res, params) as Row;
      },
      update: async (input, params) => {
        const { id, ...fields } = input as Row;
        // The library counts every list as changed. Leave out the ones the person didn't touch,
        // or saving here could undo another device's change to them.
        for (const key of Object.keys(fields) as (keyof typeof fields)[]) {
          const touched = params.changes.some(
            ({ path }) => path[0] === id && (path.length === 1 || path[1] === key),
          );
          if (Array.isArray(fields[key]) && !touched) delete (fields as any)[key];
        }
        const res = await client
          .from(table)
          .update(fields as any)
          .eq('id', id)
          .select();
        return saved(res, params) as Row;
      },
    }) as any,
  ) as unknown as Collection<T>;
}
