// Brings the online tracker's log over: Log > Copy as CSV there, paste here.
import { newCare, readTrackerLog, type NewCare } from '@core';
import { useState } from 'react';
import { useHousehold } from '@/lib/data/HouseholdProvider';
import { useTheme } from '@/theme/useTheme';
import { Button } from '@/ui/Button';
import { Field } from '@/ui/Field';
import { useSay } from '@/ui/Messages';
import { Sheet } from '@/ui/Sheet';
import { Text } from '@/ui/Text';
import { plural } from './words';

const entriesOf = (n: number) => plural(n, 'entry', 'entries');

interface Found {
  entries: NewCare[];
  here: number;
  missing: string[];
  unreadable: number;
}

export function ImportLog() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button kind="standard" label="Import tracker log" onPress={() => setOpen(true)} />
      {open && <ImportSheet onClose={() => setOpen(false)} />}
    </>
  );
}

function ImportSheet({ onClose }: { onClose: () => void }) {
  const c = useTheme();
  const store = useHousehold();
  const say = useSay();
  const [text, setText] = useState('');
  const [error, setError] = useState<string>();
  const [found, setFound] = useState<Found | null>(null);

  const check = () => {
    const log = readTrackerLog(text, store.today());
    if (!log) return setError('That isn’t the tracker’s log. Copy it again with “Copy as CSV”.');
    setError(undefined);
    setFound({
      ...newCare(log.rows, {
        // A plant in use comes before an archived one with the same name.
        plants: [...store.plants()].sort((a, b) => Number(!!a.archived_at) - Number(!!b.archived_at)), // prettier-ignore
        jobs: store.jobs().map((j) => ({ id: j.id, plantId: j.plant_id, label: j.label })),
        events: store.log().map((e) => ({
          plantId: e.plant_id,
          jobId: e.plant_job_id,
          taskType: e.task_type,
          outcome: e.outcome,
          doneOn: e.done_on,
        })),
      }),
      unreadable: log.unreadable,
    });
  };
  const add = () => {
    if (!found) return;
    const ids = found.entries.map((entry) => store.logCare(entry));
    onClose();
    say(`${entriesOf(ids.length)} added to the log`, () =>
      ids.forEach((id) => store.removeEvent(id)),
    );
  };

  if (!found)
    return (
      <Sheet title="Import tracker log" onClose={onClose}>
        <Text>
          In the online tracker, open Log and press “Copy as CSV”. Then paste it here. The tracker
          keeps its own copy.
        </Text>
        <Field
          label="Copied log"
          multiline
          autoComplete="off"
          autoCorrect={false}
          value={text}
          onChangeText={setText}
          error={error}
        />
        <Button label="Check the log" onPress={check} />
        <Button kind="standard" label="Cancel" onPress={onClose} />
      </Sheet>
    );
  const { entries, here, missing, unreadable } = found;
  return (
    <Sheet
      title={entries.length ? `Add ${entriesOf(entries.length)}?` : 'Nothing new to add'}
      onClose={onClose}
    >
      {entries.length > 0 && (
        <Text>
          From {entries[0]!.done_on} to {entries.at(-1)!.done_on}. Next dates will follow from them.
        </Text>
      )}
      {here > 0 && (
        <Text style={{ color: c.muted }}>{entriesOf(here)} already here, so left out.</Text>
      )}
      {missing.length > 0 && (
        <Text style={{ color: c.warning }}>
          Left out because no plant here has the same name: {missing.join(', ')}. Rename the plant
          to match, then import again.
        </Text>
      )}
      {unreadable > 0 && (
        <Text style={{ color: c.warning }}>
          {plural(unreadable, 'line')} couldn’t be read, so left out.
        </Text>
      )}
      {entries.length > 0 && <Button label={`Add ${entriesOf(entries.length)}`} onPress={add} />}
      <Button kind="standard" label={entries.length ? 'Cancel' : 'Close'} onPress={onClose} />
    </Sheet>
  );
}
