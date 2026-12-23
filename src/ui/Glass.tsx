// Frosted glass: only for what floats over the page.
import { Platform, View, type ViewProps } from 'react-native';
import { css } from '@/theme/useMotion';
import { useTheme } from '@/theme/useTheme';

const FROST = 'blur(16px) saturate(140%)';
const frosts =
  Platform.OS === 'web' &&
  typeof CSS !== 'undefined' &&
  (CSS.supports('backdrop-filter', FROST) || CSS.supports('-webkit-backdrop-filter', FROST));

/** `sheet` is a little less see-through, for forms. */
export function Glass({ sheet = false, style, ...props }: ViewProps & { sheet?: boolean }) {
  const c = useTheme();
  return (
    <View
      {...props}
      style={[
        {
          borderWidth: 1,
          borderColor: c.line,
          backgroundColor: !frosts ? c.solid : sheet ? c.sheet : c.glass,
        },
        frosts && css({ backdropFilter: FROST, WebkitBackdropFilter: FROST }),
        style,
      ]}
    />
  );
}
