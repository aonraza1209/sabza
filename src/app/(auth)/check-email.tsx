import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { resendConfirmation, sendPasswordReset } from '@/lib/auth/actions';
import { authMessage } from '@/lib/auth/messages';
import { useRobotCheck } from '@/lib/auth/useRobotCheck';
import { AccountPage } from '@/ui/AccountPage';
import { Button } from '@/ui/Button';
import { Notice } from '@/ui/Notice';

export default function CheckEmail() {
  const { email = '', reset } = useLocalSearchParams<{ email?: string; reset?: string }>();
  const { checked, robotBox } = useRobotCheck();
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<{ problem: boolean; text: string } | null>(null);
  const again = async () => {
    setBusy(true);
    const failure = await checked((token) =>
      reset ? sendPasswordReset(email, token) : resendConfirmation(email, token),
    );
    setSent(failure ? { problem: true, text: authMessage(failure) } : { problem: false, text: 'Sent. It can take a minute to arrive.' }); // prettier-ignore
    setBusy(false);
  };
  return (
    <AccountPage
      title="Check your email"
      intro={
        reset
          ? `If ${email || 'that address'} has an account, we sent a link to choose a new password.`
          : `We sent a link to ${email || 'your address'}. Open it to finish signing up. If you already have an account, log in instead.`
      }
    >
      <Notice>Nothing there? Look in your spam folder too.</Notice>
      {sent && <Notice problem={sent.problem}>{sent.text}</Notice>}
      {robotBox}
      {email !== '' && <Button kind="standard" label="Send it again" busy={busy} onPress={again} />}
      <Button link kind="text" label="Back to log in" onPress={() => router.replace('/log-in')} />
    </AccountPage>
  );
}
