import { View } from 'react-native';
import { motion } from '@/theme/tokens';
import { css, eased, useStill } from '@/theme/useMotion';
import { Icon } from './Icon';

/** The water drop, which fills up when the plant has been watered. */
export function Drop({ color, full = false }: { color: string; full?: boolean }) {
  const still = useStill();
  return (
    <View
      aria-hidden
      style={[
        { width: 20, height: 20 },
        full && !still && { transform: [{ scale: 1.35 }] },
        !still && eased('transform', motion.fill),
      ]}
    >
      <Icon name="drop" color={color} />
      <View
        style={[
          { position: 'absolute', top: 0, left: 0 },
          css({ clipPath: full ? 'inset(0)' : 'inset(100% 0 0 0)' }),
          !still && eased('clip-path', motion.fill),
        ]}
      >
        <Icon name="drop" color={color} filled />
      </View>
    </View>
  );
}
