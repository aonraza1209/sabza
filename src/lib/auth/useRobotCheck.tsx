import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Platform, useColorScheme, View } from 'react-native';
import { env } from '@/lib/env';
import { space } from '@/theme/tokens';
import type { AuthFailure } from './messages';
import { RobotCheck } from './robotCheck';

const on = Platform.OS === 'web' && !!env.EXPO_PUBLIC_TURNSTILE_SITE_KEY;

/**
 * Put `robotBox` above the form's button, and send through `checked`.
 * Without a site key it does nothing, so local builds work without Cloudflare.
 */
export function useRobotCheck() {
  const box = useRef<ComponentRef<typeof View>>(null);
  const check = useRef<RobotCheck | null>(null);
  const [asking, setAsking] = useState(false);
  const theme = useColorScheme() === 'dark' ? 'dark' : 'light';

  useEffect(() => {
    if (!on || !box.current) return;
    const mine = new RobotCheck(box.current as unknown as HTMLElement, theme, setAsking);
    check.current = mine;
    void mine.start();
    return () => {
      mine.stop();
      check.current = null;
      setAsking(false);
    };
  }, [theme]);

  const checked = async (
    send: (robotToken?: string) => Promise<AuthFailure | null>,
  ): Promise<AuthFailure | null> => {
    const mine = check.current;
    if (!mine) return send();
    const token = await mine.token();
    if (!token && mine.asking) return { code: 'robot_box' };
    try {
      return await send(token);
    } finally {
      mine.renew();
    }
  };

  // Takes no room until there is a box to tick.
  const robotBox = on ? <View ref={box} style={!asking && { marginTop: -space.md }} /> : null;
  return { checked, robotBox };
}
