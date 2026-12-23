// The household's data: what screens read, and the only way they change it.
import { syncState } from '@legendapp/state';
import type { ObservablePersistPlugin } from '@legendapp/state/sync';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  careItems,
  defaultPlans,
  todayIn,
  type CareItem,
  type EventInput,
  type Outcome,
  type PlanInput,
  type TaskType,
} from '@core';
import type { PhotoStore } from './photos';
import { collection, type SaveRefusedError } from './sync';
import type { CareEventRow, CarePlanRow, PlantJobRow, PlantRow, TableName, Tables } from './rows';

type PlantFields = Partial<
  Omit<PlantRow, 'id' | 'org_id' | 'created_at' | 'updated_at' | 'deleted_at' | 'created_by'>
>;
/** Changes to the schedule a new plant starts with. */
export type PlanChanges = Partial<
  Record<
    TaskType,
    {
      summerDays?: number | undefined;
      winterDays?: number | undefined;
      startOn?: string | undefined;
      boost?: { days: number; until: string } | undefined;
    }
  >
>;
type EventFields = Partial<Pick<CareEventRow, 'done_on' | 'outcome' | 'amount_ml' | 'notes'>>;

/**
 * Say what was done with a planId, a jobId or a taskType. A taskType that the plant has a plan
 * for counts towards that plan, so its next date moves.
 */
export interface LogCare extends EventFields {
  plantId: string;
  planId?: string;
  jobId?: string;
  taskType?: CareEventRow['task_type'];
  /** Only for entries brought in from elsewhere. */
  logged_at?: string;
}

export interface HouseholdOptions {
  client: SupabaseClient;
  orgId: string;
  timeZone: string;
  persistPlugin: ObservablePersistPlugin;
  photos?: PhotoStore;
  onRefused?: (error: SaveRefusedError) => void;
  retryDelayMs?: number;
  now?: () => Date;
}

export type HouseholdStore = ReturnType<typeof openHousehold>;

const live = <R extends { deleted_at: string | null }>(rows: Record<string, R> | undefined) =>
  Object.values(rows ?? {}).filter((r) => r && !r.deleted_at);

export function openHousehold(options: HouseholdOptions) {
  const { orgId, timeZone, photos, now = () => new Date() } = options;
  const shared = { onRefused: () => undefined, ...options };
  const plants = collection('plants', shared);
  const care_plans = collection('care_plans', shared, (r) => sent([plants, r.plant_id]));
  const plant_jobs = collection('plant_jobs', shared, (r) => sent([plants, r.plant_id]));
  const care_events = collection('care_events', shared, (r) =>
    sent([plants, r.plant_id], [care_plans, r.care_plan_id], [plant_jobs, r.plant_job_id]),
  );
  const tables = { plants, care_plans, plant_jobs, care_events };
  const names = Object.keys(tables) as TableName[];
  const today = () => todayIn(timeZone, now());

  /**
   * created_at stays empty until the server has the row: that is how sync knows it is new.
   * Everything the database fills in by itself is left out.
   */
  function add<T extends TableName>(table: T, fields: Partial<Tables[T]>): string {
    const id = crypto.randomUUID();
    (tables[table] as any)[id].set({ id, org_id: orgId, ...fields });
    return id;
  }
  function change<T extends TableName>(table: T, id: string, fields: Partial<Tables[T]>) {
    const row = (tables[table] as any)[id];
    if (!row.peek()) throw new Error(`No ${table} row ${id}`);
    row.assign(fields);
  }
  const stamp = () => now().toISOString();
  /** Nothing was on this device when the app opened: it is new, or was logged out. */
  let empty = false;

  return {
    today,

    // ---- read (inside an observer these re-run when data changes) ----
    plants: (): PlantRow[] =>
      live(tables.plants.get()).sort(
        (a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0) || a.name.localeCompare(b.name),
      ),
    plansOf: (plantId: string): CarePlanRow[] =>
      live(tables.care_plans.get()).filter((p) => p.plant_id === plantId),
    /** One-off jobs not done yet. */
    jobsOf: (plantId: string): PlantJobRow[] => {
      const done = new Set(live(tables.care_events.get()).map((e) => e.plant_job_id));
      return live(tables.plant_jobs.get()).filter((j) => j.plant_id === plantId && !done.has(j.id));
    },
    /** Every one-off job, done or not. */
    jobs: (): PlantJobRow[] => live(tables.plant_jobs.get()),
    /** Newest first. */
    log: (plantId?: string): CareEventRow[] =>
      live(tables.care_events.get())
        .filter((e) => !plantId || e.plant_id === plantId)
        .sort((a, b) => b.done_on.localeCompare(a.done_on) || order(b).localeCompare(order(a))),
    care: (): CareItem[] =>
      careItems(
        {
          plants: live(tables.plants.get()).map((p) => ({
            id: p.id,
            repottedOn: p.repotted_on ?? null,
            archived: !!p.archived_at,
          })),
          plans: live(tables.care_plans.get()).map(toPlan),
          jobs: live(tables.plant_jobs.get()).map((j) => ({
            id: j.id,
            plantId: j.plant_id,
            label: j.label,
          })),
          events: live(tables.care_events.get()).map(toEvent),
        },
        today(),
      ),

    // ---- change (saved on the device at once, then sent) ----
    addPlant(
      fields: PlantFields & { name: string },
      water?: { summerDays: number; winterDays: number },
      changes: PlanChanges = {},
    ): string {
      const last = Math.max(0, ...live(tables.plants.peek()).map((p) => p.sort_order ?? 0));
      const plantId = add('plants', { sort_order: last + 1, ...fields });
      for (const p of defaultPlans(today(), water)) {
        const own = changes[p.taskType];
        add('care_plans', {
          plant_id: plantId,
          task_type: p.taskType,
          summer_days: own?.summerDays ?? p.summerDays,
          winter_days: own?.winterDays ?? p.winterDays,
          start_on: own?.startOn ?? p.startOn,
          active_months: p.activeMonths,
          ...(own?.boost ? { boost_days: own.boost.days, boost_until: own.boost.until } : {}),
        });
      }
      return plantId;
    },
    /** The Undo for addPlant. To put a plant away and keep its history, archive it. */
    removePlant: (id: string) => change('plants', id, { deleted_at: stamp() }),
    updatePlant: (id: string, fields: PlantFields) => change('plants', id, fields),
    archivePlant: (id: string, archived = true) =>
      change('plants', id, { archived_at: archived ? stamp() : null }),
    /** Shown at once, also offline. The earlier photo stays stored, so Undo can bring it back. */
    setPhoto: async (plantId: string, photo: Blob) => {
      if (!photos) throw new Error('No photo storage');
      change('plants', plantId, { main_photo_path: await photos.add(plantId, photo) });
    },
    photoUrl: (path: string) => photos?.url(path) ?? Promise.resolve(null),
    updatePlan: (
      id: string,
      fields: Partial<Pick<CarePlanRow, 'summer_days' | 'winter_days' | 'active_months'>>,
    ) => change('care_plans', id, fields),
    addJob: (plantId: string, label: string) => add('plant_jobs', { plant_id: plantId, label }),

    logCare({ plantId, planId, jobId, taskType, ...fields }: LogCare): string {
      const plan = planId
        ? tables.care_plans[planId]?.peek()
        : live(tables.care_plans.peek()).find(
            (p) => p.plant_id === plantId && p.task_type === taskType && taskType !== 'custom',
          );
      if (planId && !plan) throw new Error(`No care plan ${planId}`);
      const task = jobId ? 'job' : (plan?.task_type ?? taskType);
      if (!task) throw new Error('Say what was done: a plan, a job or a task type');
      return add('care_events', {
        plant_id: plantId,
        care_plan_id: (!jobId && plan?.id) || null,
        plant_job_id: jobId ?? null,
        task_type: task,
        outcome: 'done' as Outcome,
        done_on: today(),
        // Orders entries made on the same day, also while offline.
        logged_at: stamp(),
        ...fields,
      });
    },
    updateEvent: (id: string, fields: EventFields) => change('care_events', id, fields),
    /** Also the Undo for logCare. */
    removeEvent: (id: string) => change('care_events', id, { deleted_at: stamp() }),
    restoreEvent: (id: string) => change('care_events', id, { deleted_at: null }),

    // ---- sync ----
    /** Resolves when the copy on this device has loaded. Doesn't need a connection. */
    ready: async () => {
      await photos?.ready;
      await Promise.all(
        names.map((t) => {
          tables[t].get();
          return waitUntil(() => !!syncState(tables[t]).isPersistLoaded.get());
        }),
      );
      empty = Object.keys(tables.plants.peek() ?? {}).length === 0;
    },
    /**
     * True on a new device until the household has arrived, so "no plants" isn't shown by mistake.
     * Fetching goes on by itself until it works. A plant added meanwhile ends the wait.
     */
    waiting: (): boolean => {
      const arrived = names.map((t) => !!syncState(tables[t]).isLoaded.get());
      const addedHere = live(tables.plants.get()).some((p) => !p.created_at);
      return empty && arrived.includes(false) && !addedHere;
    },
    /** Fetch other devices' changes, e.g. when the app comes back to the front. */
    refresh: async () => {
      void photos?.send();
      await Promise.all(names.map((t) => syncState(tables[t]).sync()));
    },
    /** Changes not on the server yet. */
    unsent: (): number =>
      names.reduce(
        (n, t) => n + Object.keys(syncState(tables[t]).getPendingChanges() ?? {}).length,
        photos?.unsent() ?? 0,
      ),
    /** Call on sign-out, so the next person on this device sees nothing. */
    clearDevice: async () => {
      await Promise.all([
        photos?.clear(),
        ...names.map((t) => syncState(tables[t]).clearPersist()),
      ]);
    },
  };
}

/** Whether the server has every row pointed at. It fills in created_at when it saves one. */
function sent(...links: [{ peek(): any }, string | null | undefined][]) {
  const rows = links.filter(([, id]) => id).map(([table, id]) => table.peek()?.[id as string]);
  if (rows.some((r) => !r)) return 'missing' as const;
  return rows.every((r) => r.created_at) ? ('saved' as const) : ('waiting' as const);
}

const order = (e: CareEventRow) => e.logged_at ?? e.created_at ?? '';

async function waitUntil(done: () => boolean): Promise<void> {
  while (!done()) await new Promise((r) => setTimeout(r, 5));
}

export function toPlan(p: CarePlanRow): PlanInput {
  return {
    id: p.id,
    plantId: p.plant_id,
    taskType: p.task_type,
    summerDays: p.summer_days,
    winterDays: p.winter_days,
    startOn: p.start_on,
    activeMonths: p.active_months ?? [],
    boost: p.boost_days && p.boost_until ? { days: p.boost_days, until: p.boost_until } : undefined,
  };
}

function toEvent(e: CareEventRow): EventInput {
  return {
    plantId: e.plant_id,
    carePlanId: e.care_plan_id,
    jobId: e.plant_job_id,
    taskType: e.task_type,
    outcome: e.outcome,
    doneOn: e.done_on,
    createdAt: order(e),
  };
}
