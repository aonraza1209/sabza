// Rows as the database returns them. Keep in step with supabase/migrations/0001_init.sql.
import type { Outcome, TaskType } from '@core';

/** Columns every household table has. The server fills them in. */
interface Shared {
  id: string;
  org_id: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  created_by: string;
}

export interface PlantRow extends Shared {
  name: string;
  species: string;
  pot: string;
  location: string;
  notes: string;
  condition: 'good' | 'fair' | 'poor' | null;
  condition_on: string | null;
  has_drainage: boolean | null;
  dry_to: 'top' | 'half';
  repotted_on: string | null;
  main_photo_path: string | null;
  sort_order: number;
  archived_at: string | null;
}

export interface CarePlanRow extends Shared {
  plant_id: string;
  task_type: TaskType;
  custom_label: string | null;
  summer_days: number;
  winter_days: number;
  start_on: string;
  active_months: number[];
  boost_days: number | null;
  boost_until: string | null;
}

export interface PlantJobRow extends Shared {
  plant_id: string;
  label: string;
}

export interface CareEventRow extends Shared {
  plant_id: string;
  care_plan_id: string | null;
  plant_job_id: string | null;
  task_type: TaskType | 'job';
  outcome: Outcome;
  done_on: string;
  amount_ml: number | null;
  notes: string;
  photo_path: string | null;
  /** When the person logged it. Orders entries made on the same day. */
  logged_at: string;
}

export interface Tables {
  plants: PlantRow;
  care_plans: CarePlanRow;
  plant_jobs: PlantJobRow;
  care_events: CareEventRow;
}
export type TableName = keyof Tables;
