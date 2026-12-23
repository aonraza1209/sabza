// The message bar: confirms what was just done, with Undo.
import {
  createContext,
  use,
  useCallback,
  useEffect,
  useState,
  type PropsWithChildren,
} from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { clearOfBar } from '@/theme/layout';
import { breakpoint, minTapTarget, radius, space } from '@/theme/tokens';
import { useMotion } from '@/theme/useMotion';
import { useTheme } from '@/theme/useTheme';
import { Glass } from './Glass';
import { Text } from './Text';

const SHOWN_FOR_MS = 8000;
interface Message {
  at: number;
  text: string;
  undo?: (() => void) | undefined;
}
type Say = (text: string, undo?: () => void) => void;
const MessageContext = createContext<Say | null>(null);

export function useSay(): Say {
  const say = use(MessageContext);
  if (!say) throw new Error('useSay needs Messages');
  return say;
}

export function Messages({ children }: PropsWithChildren) {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { rise } = useMotion();
  const gap = width >= breakpoint.wide ? space.lg : 12;
  const [message, setMessage] = useState<Message | null>(null);
  const say = useCallback<Say>(
    (text, undo) => setMessage((last) => ({ at: (last?.at ?? 0) + 1, text, undo })),
    [],
  );
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(null), SHOWN_FOR_MS);
    return () => clearTimeout(timer);
  }, [message]);

  return (
    <MessageContext value={say}>
      {children}
      {/* Always there, so screen readers notice when the text arrives. */}
      <View
        role="status"
        style={[styles.place, { bottom: clearOfBar(width, insets.bottom) + gap }]}
      >
        {message && (
          <Glass key={message.at} style={[styles.bar, rise]}>
            <Text style={{ flexShrink: 1 }}>{message.text}</Text>
            {message.undo && (
              <Pressable
                role="button"
                style={styles.undo}
                onPress={() => {
                  message.undo?.();
                  setMessage(null);
                }}
              >
                <Text strong style={{ color: c.primary, textDecorationLine: 'underline' }}>
                  Undo
                </Text>
              </Pressable>
            )}
          </Glass>
        )}
      </View>
    </MessageContext>
  );
}

const styles = StyleSheet.create({
  place: {
    position: 'absolute',
    left: space.md,
    right: space.md,
    alignItems: 'center',
    pointerEvents: 'box-none',
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 56,
    minWidth: 280,
    maxWidth: 560,
    gap: space.sm,
    paddingLeft: space.md,
    paddingRight: space.sm,
    paddingVertical: space.xs,
    borderRadius: radius.md,
  },
  undo: { minHeight: minTapTarget, paddingHorizontal: space.md, justifyContent: 'center' },
});
