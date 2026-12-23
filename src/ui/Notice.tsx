import { View } from 'react-native';
import { radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Text } from './Text';

/** A message about the whole form. Read out as soon as it appears. */
export function Notice({ problem = false, children }: { problem?: boolean; children: string }) {
  const c = useTheme();
  return (
    <View
      role={problem ? 'alert' : 'status'}
      style={{
        backgroundColor: problem ? c.dangerSurface : c.surface,
        borderRadius: radius.md,
        padding: space.md,
      }}
    >
      <Text style={{ color: problem ? c.danger : c.text }}>{children}</Text>
    </View>
  );
}
