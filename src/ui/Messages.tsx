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
import { breakpoint, minTapTarget, radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Text } from './Text';

const SHOWN_FOR_MS = 8000;
interface Message {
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
  const rail = useWindowDimensions().width >= breakpoint.rail;
  const [message, setMessage] = useState<Message | null>(null);
  const say = useCallback<Say>((text, undo) => setMessage({ text, undo }), []);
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
        style={[styles.place, { bottom: insets.bottom + (rail ? space.lg : 84) }]}
      >
        {message && (
          <View style={[styles.bar, { backgroundColor: c.text }]}>
            <Text style={{ color: c.bg, flexShrink: 1 }}>{message.text}</Text>
            {message.undo && (
              <Pressable
                role="button"
                style={styles.undo}
                onPress={() => {
                  message.undo?.();
                  setMessage(null);
                }}
              >
                <Text strong style={{ color: c.bg, textDecorationLine: 'underline' }}>
                  Undo
                </Text>
              </Pressable>
            )}
          </View>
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
    minHeight: 52,
    maxWidth: 560,
    gap: space.sm,
    paddingLeft: space.md,
    paddingRight: space.sm,
    paddingVertical: space.xs,
    borderRadius: radius.md,
  },
  undo: { minHeight: minTapTarget, paddingHorizontal: space.md, justifyContent: 'center' },
});
