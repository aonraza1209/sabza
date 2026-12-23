// Bundled with the app: the security headers block fonts from other sites.
import { Figtree_400Regular } from '@expo-google-fonts/figtree/400Regular';
import { Figtree_600SemiBold } from '@expo-google-fonts/figtree/600SemiBold';
import { Gabarito_600SemiBold } from '@expo-google-fonts/gabarito/600SemiBold';

export const fontFiles = { Figtree_400Regular, Figtree_600SemiBold, Gabarito_600SemiBold };
export const font = {
  body: 'Figtree_400Regular',
  strong: 'Figtree_600SemiBold',
  heading: 'Gabarito_600SemiBold',
} as const;
