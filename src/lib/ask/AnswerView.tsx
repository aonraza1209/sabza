// An answer from the AI, as plain text, and what it offers to change. Nothing changes by itself.
import { useSelector } from '@legendapp/state/react';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { TASK_NAMES } from '@/lib/care/words';
import { useHousehold } from '@/lib/data/HouseholdProvider';
import type { AnsweredQuestion } from '@/lib/data/household';
import type { PlantRow } from '@/lib/data/rows';
import { PlantPhoto } from '@/lib/plants/PlantPhoto';
import { formatDay } from '@/lib/plants/words';
import { everyWords } from '@/lib/schedule/words';
import { radius, space, type } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Button } from '@/ui/Button';
import { Icon } from '@/ui/Icon';
import { Text } from '@/ui/Text';
import { SURE, withAnswer } from './words';

export function AnswerView({
  plant,
  asked,
  today,
}: {
  plant: PlantRow;
  asked: AnsweredQuestion;
  today: string;
}) {
  const c = useTheme();
  const { answer } = asked;
  return (
    <View style={{ gap: space.md }}>
      <View style={styles.question}>
        {asked.photo_path && (
          <View style={{ width: 72 }}>
            <PlantPhoto
              plant={{ ...plant, main_photo_path: asked.photo_path }}
              alt="The photo you asked about"
              ratio={1}
              corners={radius.md}
              leaf={32}
            />
          </View>
        )}
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text strong>{asked.question}</Text>
          <Text style={{ color: c.muted, fontSize: type.small }}>
            {formatDay(asked.created_at.slice(0, 10), today)}
          </Text>
        </View>
      </View>
      <View style={{ gap: space.xs }}>
        <Text>{answer.answer}</Text>
        <Text style={{ color: c.muted }}>
          {SURE[answer.confidence]}. AI can be wrong, so check before you act.
        </Text>
      </View>
      <Steps title="Do now" steps={answer.do_now} />
      <Steps title="Watch for" steps={answer.watch_for} />
      {!plant.archived_at && <Offers plant={plant} asked={asked} today={today} />}
    </View>
  );
}

function Steps({ title, steps }: { title: string; steps: readonly string[] }) {
  if (!steps.length) return null;
  return (
    <View style={{ gap: space.xs }}>
      <Text strong>{title}</Text>
      <View role="list" aria-label={title} style={{ gap: space.xs }}>
        {steps.map((step, i) => (
          <View key={i} role="listitem" style={{ flexDirection: 'row', gap: space.sm }}>
            <Text aria-hidden>•</Text>
            <Text style={{ flex: 1 }}>{step}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function Offers({
  plant,
  asked: { answer, created_at },
  today,
}: {
  plant: PlantRow;
  asked: AnsweredQuestion;
  today: string;
}) {
  const store = useHousehold();
  const { job, schedule } = answer;
  const jobAdded = useSelector(() =>
    store.jobs().some((j) => j.plant_id === plant.id && j.label === job),
  );
  const plan = useSelector(() =>
    store.plansOf(plant.id).find((p) => p.task_type === schedule?.task),
  );
  const notes = plant.notes ?? '';
  const noted = notes.includes(answer.answer);
  const changed =
    plan?.summer_days === schedule?.summer_days && plan?.winter_days === schedule?.winter_days;

  // Each hands back its Undo, or says why it couldn't be done.
  const addJob = () => {
    const id = store.addJob(plant.id, job!);
    return () => store.removeJob(id);
  };
  const change = () => {
    const { id, summer_days, winter_days } = plan!;
    store.updatePlan(id, {
      summer_days: schedule!.summer_days,
      winter_days: schedule!.winter_days,
    });
    return () => store.updatePlan(id, { summer_days, winter_days });
  };
  const note = () => {
    const after = withAnswer(notes, formatDay(created_at.slice(0, 10), today), answer.answer);
    if (!after) return 'The notes are full. Shorten them under Edit first.';
    store.updatePlant(plant.id, { notes: after });
    return () => store.updatePlant(plant.id, { notes });
  };

  return (
    <View style={{ gap: space.sm }}>
      {job && (
        <Offer
          what={`Job: ${job}`}
          button="Add this job"
          done={jobAdded && 'Added to the jobs'}
          onPress={addJob}
        />
      )}
      {plan && schedule && (
        <Offer
          what={`${TASK_NAMES[schedule.task]}: ${everyWords(schedule.winter_days, schedule.summer_days).toLowerCase()}. ${changed ? '' : `Now ${everyWords(plan.winter_days, plan.summer_days).toLowerCase()}.`}`.trim()}
          button="Change the schedule"
          done={changed && 'The schedule matches'}
          onPress={change}
        />
      )}
      <Offer button="Save to the notes" done={noted && 'Saved in the notes'} onPress={note} />
    </View>
  );
}

/** Messages with Undo sit behind an open sheet, so an offer has its own. */
function Offer({
  what,
  button,
  done,
  onPress,
}: {
  what?: string;
  button: string;
  done: string | false;
  onPress: () => (() => void) | string;
}) {
  const c = useTheme();
  const [result, setResult] = useState<{ undo?: () => void; problem?: string }>({});
  const press = () => {
    const after = onPress();
    setResult(typeof after === 'string' ? { problem: after } : { undo: after });
  };
  return (
    <View style={[styles.offer, { backgroundColor: c.surface }]}>
      {!!what && <Text>{what}</Text>}
      {!done && <Button kind="standard" label={button} onPress={press} />}
      <View role="status">
        {done ? (
          <View style={styles.done}>
            <Icon name="check" color={c.primary} />
            <Text strong style={{ color: c.primary }}>
              {done}
            </Text>
            {result.undo && (
              <Button kind="text" label="Undo" about={button} onPress={result.undo} />
            )}
          </View>
        ) : (
          result.problem && <Text style={{ color: c.danger }}>{result.problem}</Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  question: { flexDirection: 'row', gap: space.md, alignItems: 'center' },
  offer: { borderRadius: radius.md, padding: space.md, gap: space.sm, alignItems: 'flex-start' },
  done: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 48 },
});
