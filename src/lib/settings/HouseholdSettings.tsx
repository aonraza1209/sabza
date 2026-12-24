// The household's name and time zone. Owners change them, everyone sees them.
import { View } from 'react-native';
import { useSession, type Home } from '@/lib/auth/session';
import { useForm } from '@/lib/auth/useForm';
import { useHousehold } from '@/lib/data/HouseholdProvider';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Button } from '@/ui/Button';
import { Field } from '@/ui/Field';
import { useSay } from '@/ui/Messages';
import { Notice } from '@/ui/Notice';
import { Select } from '@/ui/Select';
import { Heading, Text } from '@/ui/Text';
import { asFailure, settingsForm, zoneOptions, zoneWords } from './words';

export function HouseholdSettings({ home, owner }: { home: Home; owner: boolean }) {
  const c = useTheme();
  return (
    <View style={{ gap: space.md }}>
      <Heading level={2}>Household</Heading>
      {owner ? (
        <Form key={`${home.name} ${home.timeZone}`} home={home} />
      ) : (
        <View>
          <Text strong>{home.name}</Text>
          <Text style={{ color: c.muted }}>Time zone: {zoneWords(home.timeZone)}</Text>
        </View>
      )}
    </View>
  );
}

function Form({ home }: { home: Home }) {
  const c = useTheme();
  const say = useSay();
  const store = useHousehold();
  const { reload } = useSession();
  const start = { name: home.name, timeZone: home.timeZone };
  const form = useForm(settingsForm, start, async (values) => {
    const problem = await store.changeHousehold(values);
    if (problem) return asFailure(problem);
    await reload();
    say('Household saved');
    return null;
  });
  const zone = form.field('timeZone');
  return (
    <>
      {form.message && <Notice problem>{form.message}</Notice>}
      <Field label="Household name" autoComplete="off" {...form.field('name')} />
      <View style={{ gap: space.xs }}>
        <Select
          label="Time zone"
          options={zoneOptions(home.timeZone)}
          value={zone.value ?? home.timeZone}
          onChange={zone.onChangeText}
        />
        <Text style={{ color: c.muted }}>Decides when a new day of care starts.</Text>
      </View>
      <View style={{ alignItems: 'flex-start' }}>
        <Button label="Save" busy={form.busy} onPress={form.submit} />
      </View>
    </>
  );
}
