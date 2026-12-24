// The household's data: what screens read, and the only way they change it.
import { observable, syncState } from '@legendapp/state';
import type { ObservablePersistPlugin } from '@legendapp/state/sync';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  careItems,
  defaultPlans,
  readAnswer,
  TASK_TYPES,
  todayIn,
  type Answer,
  type AskProblem,
  type AskRequest,
  type CareItem,
  type EventInput,
  type FeedingPlan,
  type Outcome,
  type PlanInput,
  type TaskType,
} from '@core';
import { cancelInvitation, createInvitation, listInvitations } from './invitations';
import { changeHousehold, changeRole, listMembers, removeMember, type Role } from './members';
import type { PhotoStore } from './photos';
import { askPlant, draftPlan, identifyPlant, type NewPlantAsk } from './questions';
import { collection, packLists, unpackLists, type SaveRefusedError } from './sync';
import type {
  CareEventRow,
  CarePlanRow,
  FertiliserRow,
  PlantJobRow,
  PlantQuestionRow,
  PlantRow,
  TableName,
  Tables,
} from './rows';

type PlantFields = Partial<
  Omit<PlantRow, 'id' | 'org_id' | 'created_at' | 'updated_at' | 'deleted_at' | 'created_by'>
>;
/** Changes to the schedule a new plant starts with. Null leaves the task out. */
export type PlanChanges = Partial<
  Record<
    TaskType,
    {
      summerDays?: number | undefined;
      winterDays?: number | undefined;
      startOn?: string | undefined;
      activeMonths?: number[] | undefined;
      boost?: { days: number; until: string } | undefined;
      feeding?: Pick<PlanFields, 'fertiliser_id' | 'feed_strength' | 'feed_tip'> | undefined;
    } | null
  >
>;
/** What the schedule editor can change. */
export type PlanFields = Partial<
  Pick<
    CarePlanRow,
    | 'custom_label'
    | 'summer_days'
    | 'winter_days'
    | 'start_on'
    | 'active_months'
    | 'fertiliser_id'
    | 'feed_strength'
    | 'feed_ml'
    | 'feed_tip'
  >
>;
export type FertiliserFields = Pick<FertiliserRow, 'name' | 'label_dose' | 'dose_unit'>;
type EventFields = Partial<Pick<CareEventRow, 'done_on' | 'outcome' | 'amount_ml' | 'notes'>>;

/** Set `taskType` to say it was another plant or task; the plan it counts towards follows. */
type EventChange = EventFields &
  ({ taskType?: never } | { plantId: string; taskType: TaskType; planId?: string | undefined });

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

export type AnsweredQuestion = Omit<PlantQuestionRow, 'answer'> & { answer: Answer };

export type HouseholdStore = ReturnType<typeof openHousehold>;

/** A suggested feeding plan, as the care plan's columns. */
export const feedingFields = (plan: FeedingPlan) => ({
  summer_days: plan.days,
  winter_days: plan.days,
  active_months: [...plan.months],
  feed_strength: plan.strength,
  feed_tip: plan.tip,
});

const live = <R extends { deleted_at: string | null }>(rows: Record<string, R> | undefined) =>
  Object.values(rows ?? {}).filter((r) => r && !r.deleted_at);

export function openHousehold(options: HouseholdOptions) {
  const { client, orgId, photos, now = () => new Date() } = options;
  const shared = { onRefused: () => undefined, ...options };
  const plants = collection('plants', shared);
  const fertilisers = collection('fertilisers', shared);
  const care_plans = collection('care_plans', shared, (r) =>
    sent([plants, r.plant_id], [fertilisers, r.fertiliser_id]),
  );
  const plant_jobs = collection('plant_jobs', shared, (r) => sent([plants, r.plant_id]));
  const care_events = collection('care_events', shared, (r) =>
    sent([plants, r.plant_id], [care_plans, r.care_plan_id], [plant_jobs, r.plant_job_id]),
  );
  const plant_questions = collection('plant_questions', shared);
  const tables = { plants, fertilisers, care_plans, plant_jobs, care_events, plant_questions };
  const names = Object.keys(tables) as TableName[];
  const zone = observable(options.timeZone);
  const today = () => todayIn(zone.get(), now());

  /**
   * created_at stays empty until the server has the row: that is how sync knows it is new.
   * Everything the database fills in by itself is left out.
   */
  function add<T extends TableName>(table: T, fields: Partial<Tables[T]>): string {
    const id = crypto.randomUUID();
    (tables[table] as any)[id].set({ id, org_id: orgId, ...packLists(fields) });
    return id;
  }
  function change<T extends TableName>(table: T, id: string, fields: Partial<Tables[T]>) {
    const row = (tables[table] as any)[id];
    if (!row.peek()) throw new Error(`No ${table} row ${id}`);
    row.assign(packLists(fields));
  }
  const stamp = () => now().toISOString();
  /** The plan that care counts towards. Tasks of the person's own need the plan's id. */
  function planFor({
    plantId,
    planId,
    taskType,
  }: Pick<LogCare, 'plantId' | 'planId' | 'taskType'>) {
    const plan = planId
      ? tables.care_plans[planId]?.peek()
      : live(tables.care_plans.peek()).find(
          (p) => p.plant_id === plantId && p.task_type === taskType && taskType !== 'custom',
        );
    if (planId && !plan) throw new Error(`No care plan ${planId}`);
    return plan;
  }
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
      live(tables.care_plans.get())
        .filter((p) => p.plant_id === plantId)
        .map(unpackLists)
        .sort(
          (a, b) =>
            TASK_TYPES.indexOf(a.task_type) - TASK_TYPES.indexOf(b.task_type) ||
            (a.custom_label ?? '').localeCompare(b.custom_label ?? ''),
        ),
    fertilisers: (): FertiliserRow[] =>
      live(tables.fertilisers.get()).sort((a, b) => a.name.localeCompare(b.name)),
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
    /** What the person called the job or the task of their own. Also after it was removed. */
    ownName: (entry: Pick<CareEventRow, 'care_plan_id' | 'plant_job_id'>): string | null =>
      (entry.plant_job_id
        ? tables.plant_jobs[entry.plant_job_id]?.get()?.label
        : entry.care_plan_id && tables.care_plans[entry.care_plan_id]?.get()?.custom_label) || null,
    /** Answered questions, newest first. */
    questionsOf: (plantId: string): AnsweredQuestion[] =>
      live(tables.plant_questions.get())
        .filter((q) => q.plant_id === plantId && q.status === 'answered')
        .flatMap((q) => {
          const answer = readAnswer(unpackLists(q).answer);
          return answer ? [{ ...q, answer }] : [];
        })
        .sort((a, b) => b.created_at.localeCompare(a.created_at)),
    care: (): CareItem[] =>
      careItems(
        {
          plants: live(tables.plants.get()).map((p) => ({
            id: p.id,
            repottedOn: p.repotted_on ?? null,
            archived: !!p.archived_at,
          })),
          plans: live(tables.care_plans.get()).map((p) => toPlan(unpackLists(p))),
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
      for (const p of defaultPlans(today(), water, fields.species)) {
        const own = changes[p.taskType];
        if (own === null) continue;
        add('care_plans', {
          plant_id: plantId,
          task_type: p.taskType,
          summer_days: own?.summerDays ?? p.summerDays,
          winter_days: own?.winterDays ?? p.winterDays,
          start_on: own?.startOn ?? p.startOn,
          active_months: own?.activeMonths ?? p.activeMonths,
          ...('feeding' in p && p.feeding
            ? { feed_strength: p.feeding.strength, feed_tip: p.feeding.tip }
            : {}),
          ...own?.feeding,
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
    /** Adding back a task that was removed brings its history back too. */
    addPlan: (plantId: string, taskType: TaskType, fields: PlanFields): string => {
      const before = Object.values(tables.care_plans.peek() ?? {}).find(
        (p) => p?.plant_id === plantId && p.task_type === taskType && taskType !== 'custom',
      );
      if (!before) return add('care_plans', { plant_id: plantId, task_type: taskType, ...fields });
      change('care_plans', before.id, { ...fields, deleted_at: null });
      return before.id;
    },
    updatePlan: (id: string, fields: PlanFields) => change('care_plans', id, fields),
    removePlan: (id: string) => change('care_plans', id, { deleted_at: stamp() }),
    restorePlan: (id: string) => change('care_plans', id, { deleted_at: null }),
    addFertiliser: (fields: FertiliserFields) => add('fertilisers', fields),
    updateFertiliser: (id: string, fields: Partial<FertiliserFields>) =>
      change('fertilisers', id, fields),
    /** The Undo for addFertiliser. */
    removeFertiliser: (id: string) => change('fertilisers', id, { deleted_at: stamp() }),
    addJob: (plantId: string, label: string) => add('plant_jobs', { plant_id: plantId, label }),
    /** The Undo for addJob. */
    removeJob: (id: string) => change('plant_jobs', id, { deleted_at: stamp() }),

    /** Keeps a photo for a question. Returns its path, for `ask`. */
    addQuestionPhoto: (plantId: string, photo: Blob): Promise<string> => {
      if (!photos) throw new Error('No photo storage');
      return photos.add(plantId, photo);
    },
    /**
     * Asks the AI, which needs a connection. Null when it worked: the answer is then on its way to
     * `questionsOf`. Asking again with the same id never asks, or costs, twice.
     */
    ask: async (request: AskRequest): Promise<AskProblem | null> => {
      if (!tables.plants[request.plantId]?.peek()?.created_at) return 'offline';
      if (request.photoPath && !(await photos?.sent(request.photoPath))) return 'offline';
      const problem = await askPlant(client, request);
      if (!problem) void syncState(tables.plant_questions).sync();
      return problem;
    },
    /** Names the plant in a photo. Like `ask`, trying again with the same id never costs twice. */
    identifyPlant: (request: NewPlantAsk<'identify'>) => identifyPlant(client, orgId, request),
    /** Drafts a care plan. Nothing is saved until the person approves it with `addPlant`. */
    draftPlan: (request: NewPlantAsk<'plan'>) => draftPlan(client, orgId, request),
    removeQuestion: (id: string) => change('plant_questions', id, { deleted_at: stamp() }),
    restoreQuestion: (id: string) => change('plant_questions', id, { deleted_at: null }),

    logCare({ plantId, planId, jobId, taskType, ...fields }: LogCare): string {
      const plan = planFor({ plantId, planId, taskType });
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
    /** Hands back its Undo. */
    updateEvent: (id: string, { taskType, ...rest }: EventChange) => {
      const { plantId, planId, ...fields } = rest as Partial<LogCare>;
      const after: Partial<CareEventRow> = { ...fields };
      if (taskType && plantId)
        Object.assign(after, {
          plant_id: plantId,
          care_plan_id: planFor({ plantId, planId, taskType })?.id ?? null,
          task_type: taskType,
        });
      const row = tables.care_events[id]?.peek();
      const before = Object.fromEntries(
        Object.keys(after).map((k) => [k, row?.[k as keyof CareEventRow] ?? (k === 'notes' ? '' : null)]), // prettier-ignore
      );
      change('care_events', id, after);
      return () => change('care_events', id, before);
    },
    /** Also the Undo for logCare. */
    removeEvent: (id: string) => change('care_events', id, { deleted_at: stamp() }),
    restoreEvent: (id: string) => change('care_events', id, { deleted_at: null }),

    // ---- the household and its people (these need a connection) ----
    members: () => listMembers(client, orgId),
    changeRole: (memberId: string, role: Role) => changeRole(client, memberId, role),
    /** Also how someone leaves. */
    removeMember: (memberId: string) => removeMember(client, memberId),
    changeHousehold: (fields: { name: string; timeZone: string }) =>
      changeHousehold(client, orgId, fields),
    /** Only owners get any. */
    invitations: () => listInvitations(client, orgId),
    invite: (name: string) => createInvitation(client, orgId, name),
    cancelInvitation: (id: string) => cancelInvitation(client, id),
    /** Every due date follows. */
    setTimeZone: (timeZone: string) => zone.set(timeZone),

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
      // Questions are extra: never hold up the plants for them.
      const needed = names.filter((t) => t !== 'plant_questions');
      const arrived = needed.map((t) => !!syncState(tables[t]).isLoaded.get());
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
    label: p.custom_label ?? null,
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
