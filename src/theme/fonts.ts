// Bundled with the app: the security headers block fonts from other sites.
import { Manrope_400Regular } from '@expo-google-fonts/manrope/400Regular';
import { Manrope_700Bold } from '@expo-google-fonts/manrope/700Bold';
import { Syne_700Bold } from '@expo-google-fonts/syne/700Bold';

export const fontFiles = { Manrope_400Regular, Manrope_700Bold, Syne_700Bold };
export const font = {
  body: 'Manrope_400Regular',
  strong: 'Manrope_700Bold',
  heading: 'Syne_700Bold',
} as const;
