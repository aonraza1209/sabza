import { Text as Base, useWindowDimensions, type TextProps } from 'react-native';
import { font } from '@/theme/fonts';
import { breakpoint, type as size } from '@/theme/tokens';
import { css } from '@/theme/useMotion';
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
  const wide = useWindowDimensions().width >= breakpoint.wide;
  const title = wide ? size.titleWide : size.title;
  const look =
    level === 1
      ? {
          fontFamily: font.heading,
          fontSize: title,
          lineHeight: Math.round(title * 1.1),
          letterSpacing: title * -0.025,
          ...css({ textWrap: 'balance' }),
        }
      : { fontFamily: font.strong, fontSize: size.heading, lineHeight: 26 };
  return (
    <Base role="heading" aria-level={level} {...props} style={[{ color: c.text }, look, style]} />
  );
}
