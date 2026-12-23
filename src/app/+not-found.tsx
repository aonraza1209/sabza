import { router, Stack } from 'expo-router';
import { AccountPage } from '@/ui/AccountPage';
import { Button } from '@/ui/Button';

export default function NotFound() {
  return (
    <>
      <Stack.Screen options={{ title: 'Not found', headerShown: false }} />
      <AccountPage title="This page doesn’t exist.">
        <Button link label="Go to Home" onPress={() => router.replace('/')} />
      </AccountPage>
    </>
  );
}
