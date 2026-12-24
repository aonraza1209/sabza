// The questions already asked about a plant. Nothing is shown until there is one.
import { useSelector } from '@legendapp/state/react';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useHousehold } from '@/lib/data/HouseholdProvider';
import { formatDay } from '@/lib/plants/words';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Button } from '@/ui/Button';
import { Heading, Text } from '@/ui/Text';

const AT_ONCE = 3;

export function Questions({
  plantId,
  today,
  onOpen,
}: {
  plantId: string;
  today: string;
  onOpen: (id: string) => void;
}) {
  const c = useTheme();
  const store = useHousehold();
  const [shown, setShown] = useState(AT_ONCE);
  const all = useSelector(() => store.questionsOf(plantId));
  if (!all.length) return null;
  return (
    <View style={{ gap: space.sm }}>
      <Heading level={2}>Questions</Heading>
      <View role="list">
        {all.slice(0, shown).map((q) => (
          <View key={q.id} role="listitem" style={[styles.row, { borderColor: c.line }]}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text strong numberOfLines={2}>
                {q.question}
              </Text>
              <Text style={{ color: c.muted }}>{formatDay(q.created_at.slice(0, 10), today)}</Text>
            </View>
            <Button kind="text" label="Open" about={q.question} onPress={() => onOpen(q.id)} />
          </View>
        ))}
      </View>
      {all.length > shown && (
        <View style={{ alignItems: 'flex-start' }}>
          <Button
            kind="standard"
            label="Show older questions"
            onPress={() => setShown(shown + AT_ONCE * 3)}
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: space.xs,
    borderTopWidth: 1,
  },
});
