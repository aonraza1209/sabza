import { router } from 'expo-router';
import { AccountPage } from '@/ui/AccountPage';
import { Button } from '@/ui/Button';
import { Notice } from '@/ui/Notice';
import { authMessage } from '@/lib/auth/messages';
import { useSession } from '@/lib/auth/session';

export default function Welcome() {
  const { linkError } = useSession();
  return (
    <AccountPage
      title="Know which plants need you today"
      intro="Sabza tells you when to check the soil, and keeps a log of the care your household gives."
    >
      {linkError && <Notice problem>{authMessage({ code: linkError })}</Notice>}
      <Button link label="Sign up" onPress={() => router.push('/sign-up')} />
      <Button link kind="standard" label="Log in" onPress={() => router.push('/log-in')} />
    </AccountPage>
  );
}
