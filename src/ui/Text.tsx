import { Text as Base, type TextProps } from 'react-native';
import { font } from '@/theme/fonts';
import { type as size } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

export function Text({ strong, style, ...props }: TextProps & { strong?: boolean }) {
  const c = useTheme();
  return (
    <Base
      {...props}
      style={[
        {
          color: c.text,
          fontFamily: strong ? font.strong : font.body,
          fontSize: size.body,
          lineHeight: 24,
        },
        style,
      ]}
    />
  );
}

export function Heading({ level = 1, style, ...props }: TextProps & { level?: 1 | 2 }) {
  const c = useTheme();
  const big = level === 1;
  return (
    <Base
      role="heading"
      aria-level={level}
      {...props}
      style={[
        {
          color: c.text,
          fontFamily: font.heading,
          fontSize: big ? size.title : size.heading,
          lineHeight: big ? 32 : 26,
        },
        style,
      ]}
    />
  );
}
