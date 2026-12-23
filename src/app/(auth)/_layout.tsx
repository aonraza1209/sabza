import { Stack } from 'expo-router';
import { Only } from '@/lib/auth/Only';

export default function AuthLayout() {
  return (
    <Only when="signed-out">
      <Stack screenOptions={{ headerShown: false, title: 'Sabza' }} />
    </Only>
  );
}
