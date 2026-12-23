// Brings plants in from a Sabza plants file, after showing what is in it.
import { newPlants, readPlantFile, type ImportedPlant } from '@core';
import { useState } from 'react';
import { useHousehold } from '@/lib/data/HouseholdProvider';
import { chooseFile } from '@/lib/data/image';
import { importPlants } from '@/lib/data/importPlants';
import { useTheme } from '@/theme/useTheme';
import { Button } from '@/ui/Button';
import { useSay } from '@/ui/Messages';
import { Sheet } from '@/ui/Sheet';
import { Text } from '@/ui/Text';

const MAX_FILE_BYTES = 40_000_000;
const count = (n: number) => `${n} ${n === 1 ? 'plant' : 'plants'}`;

export function ImportPlants() {
  const c = useTheme();
  const store = useHousehold();
  const say = useSay();
  const [found, setFound] = useState<{ fresh: ImportedPlant[]; here: number } | null>(null);
  const [busy, setBusy] = useState(false);

  const choose = async () => {
    const file = await chooseFile('.json,application/json');
    if (!file) return;
    const plants = file.size <= MAX_FILE_BYTES ? readPlantFile(await file.text()) : null;
    if (!plants) return say('That isn’t a Sabza plants file. Nothing was added.');
    const fresh = newPlants(plants, store.plants());
    if (!fresh.length) return say('Those plants are already here. Nothing was added.');
    setFound({ fresh, here: plants.length - fresh.length });
  };
  const add = async () => {
    if (!found || busy) return;
    setBusy(true);
    const ids = await importPlants(store, found.fresh);
    setBusy(false);
    setFound(null);
    say(`${count(ids.length)} added`, () => ids.forEach((id) => store.removePlant(id)));
  };
  return (
    <>
      <Button kind="standard" label="Import plants" onPress={() => void choose()} />
      {found && (
        <Sheet title={`Add ${count(found.fresh.length)}?`} onClose={() => setFound(null)}>
          <Text>{found.fresh.map((p) => p.name).join(', ')}</Text>
          {found.here > 0 && (
            <Text style={{ color: c.muted }}>
              {count(found.here)} in the file {found.here === 1 ? 'is' : 'are'} already here and
              will be left as {found.here === 1 ? 'it is' : 'they are'}.
            </Text>
          )}
          <Button
            label={`Add ${count(found.fresh.length)}`}
            busy={busy}
            onPress={() => void add()}
          />
          <Button kind="standard" label="Cancel" onPress={() => setFound(null)} />
        </Sheet>
      )}
    </>
  );
}
