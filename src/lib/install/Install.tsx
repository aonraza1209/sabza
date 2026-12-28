// Putting Sabza on the home screen: a part of Settings, and a button at the end of Today on phones.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Button } from '@/ui/Button';
import { useSay } from '@/ui/Messages';
import { Sheet } from '@/ui/Sheet';
import { Heading, Text } from '@/ui/Text';
import { askToInstall, onPhone, useWayToInstall } from './install';
import { STEPS } from './way';

/** Nothing once Sabza is installed. */
export function InstallSettings() {
  const c = useTheme();
  const way = useWayToInstall();
  if (way === 'installed') return null;
  const phone = onPhone();
  return (
    <View style={{ gap: space.md }}>
      <Heading level={2}>{phone ? 'Sabza on this phone' : 'Sabza as an app'}</Heading>
      <Text style={{ color: c.muted }}>
        {phone
          ? 'Get an icon on your home screen. Sabza then opens like any other app, also without a connection.'
          : 'For your phone, open this page in its browser and look here again.'}
      </Text>
      {way !== 'elsewhere' && (
        <View style={{ alignItems: 'flex-start' }}>
          <InstallButton label={phone ? 'Install Sabza' : 'Install on this computer'} />
        </View>
      )}
    </View>
  );
}

/** For the end of Today: only on phones, until Sabza is installed. */
export function InstallLink() {
  const way = useWayToInstall();
  if (way === 'installed' || !onPhone()) return null;
  return (
    <View style={{ alignItems: 'flex-start' }}>
      <InstallButton label="Install Sabza on this phone" />
    </View>
  );
}

function InstallButton({ label }: { label: string }) {
  const c = useTheme();
  const say = useSay();
  const way = useWayToInstall();
  const [open, setOpen] = useState(false);
  const steps = way === 'apple' || way === 'android' ? STEPS[way] : null;
  const press = async () => {
    if (steps) return setOpen(true);
    if (await askToInstall()) say('Sabza is being installed. Look for its icon.');
  };
  return (
    <>
      <Button kind="standard" label={label} onPress={() => void press()} />
      {open && steps && (
        <Sheet title="Install Sabza" onClose={() => setOpen(false)}>
          <View role="list" style={{ gap: space.md }}>
            {steps.map((step, i) => (
              <View key={step} role="listitem" style={styles.step}>
                <Text strong style={{ color: c.primary, minWidth: space.md }}>
                  {i + 1}
                </Text>
                <Text style={{ flex: 1 }}>{step}</Text>
              </View>
            ))}
          </View>
          {way === 'apple' && (
            <Text style={{ color: c.muted }}>
              No “Add to Home Screen”? Open this page in Safari.
            </Text>
          )}
          <Button label="OK" onPress={() => setOpen(false)} />
        </Sheet>
      )}
    </>
  );
}

const styles = StyleSheet.create({ step: { flexDirection: 'row', gap: space.sm } });
