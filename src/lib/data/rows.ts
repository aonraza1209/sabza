// Rows as the database returns them. Keep in step with supabase/migrations.
import type { DoseUnit, LightLevel, Outcome, TaskType } from '@core';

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
  pot_width_cm: number | null;
  dry_to: 'top' | 'half';
  /** The light where it stands. */
  light: LightLevel | null;
  /** Its own light needs, all three or none. None means the usual for its type. */
  light_best: LightLevel | null;
  light_lowest: LightLevel | null;
  light_strongest: LightLevel | null;
  light_tip: string;
  about: string;
  /** Harm to children and pets. */
  safety: string;
  /** The mix, and when to repot. */
  soil: string;
  pruning: string;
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
  /** The feeding plan. Empty for other tasks. */
  fertiliser_id: string | null;
  /** Percent of the dose on the label. */
  feed_strength: number | null;
  /** Mixed feed to give. Null to work it out from the pot's width. */
  feed_ml: number | null;
  feed_tip: string;
}

export interface FertiliserRow extends Shared {
  name: string;
  /** The label's dose for one litre of water. */
  label_dose: number | null;
  dose_unit: DoseUnit;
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

/** Only the server adds these. The app can delete them. */
export interface PlantQuestionRow extends Shared {
  plant_id: string;
  question: string;
  photo_path: string | null;
  status: 'asking' | 'answered' | 'failed';
  /** Read it with `readAnswer`: it was written by an AI. */
  answer: unknown;
}

export interface Tables {
  plants: PlantRow;
  fertilisers: FertiliserRow;
  care_plans: CarePlanRow;
  plant_jobs: PlantJobRow;
  care_events: CareEventRow;
  plant_questions: PlantQuestionRow;
}
export type TableName = keyof Tables;
