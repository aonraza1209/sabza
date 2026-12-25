// What an invitation link opens, signed in or not.
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { useSession } from '@/lib/auth/session';
import { acceptInvitation, findInvitation } from '@/lib/data/invitations';
import type { MemberProblem } from '@/lib/data/members';
import { invite, isToken } from '@/lib/invite';
import { problemWords } from '@/lib/settings/words';
import { supabase } from '@/lib/supabase';
import { AccountPage } from '@/ui/AccountPage';
import { Button } from '@/ui/Button';
import { Notice } from '@/ui/Notice';

type Found = Awaited<ReturnType<typeof findInvitation>>;

export default function Join() {
  const { i } = useLocalSearchParams<{ i?: string }>();
  const { session, reload, signOut } = useSession();
  const token = isToken(i) ? i : null;
  const [found, setFound] = useState<Found | null>(null);
  const [problem, setProblem] = useState<MemberProblem | null>(null);
  const [busy, setBusy] = useState(false);

  const look = useCallback(async (): Promise<Found> => {
    if (!token || !supabase) return { problem: 'invitation_over' };
    invite.keep(token);
    const now = await findInvitation(supabase, token);
    if ('problem' in now && now.problem === 'invitation_over') invite.forget();
    return now;
  }, [token]);
  useEffect(() => {
    let current = true;
    void look().then((now) => current && setFound(now));
    return () => {
      current = false;
    };
  }, [look]);

  if (session.status === 'new-password') return <Redirect href="/new-password" />;
  const start = () => {
    invite.forget();
    router.replace('/');
  };

  if (!found) return <AccountPage title="Opening your invitation…" />;
  if ('problem' in found || problem === 'invitation_over') {
    const over = problem === 'invitation_over' || ('problem' in found && found.problem === 'invitation_over'); // prettier-ignore
    return over ? (
      <AccountPage
        title="This invitation has ended"
        intro="It was already used or cancelled, or it’s more than 7 days old. Ask the person who sent it for a new link."
      >
        <Button link label="Go to Sabza" onPress={start} />
      </AccountPage>
    ) : (
      <AccountPage title="Can’t open your invitation">
        <Notice problem>{problemWords('problem' in found ? found.problem : 'failed')}</Notice>
        <Button
          label="Try again"
          onPress={() => {
            setFound(null);
            void look().then(setFound);
          }}
        />
      </AccountPage>
    );
  }

  const join = async () => {
    if (!supabase || !token || busy) return;
    setBusy(true);
    setProblem(null);
    const failed = await acceptInvitation(supabase, token);
    if (failed) {
      if (failed === 'invitation_over') invite.forget();
      setProblem(failed);
      setBusy(false);
      return;
    }
    invite.forget();
    await reload();
    router.replace('/');
  };
  const signedIn = session.status === 'ready' || session.status === 'no-household';
  const email = session.status === 'ready' ? session.home.email : session.status === 'no-household' ? session.email : ''; // prettier-ignore
  return (
    <AccountPage
      title={`Join ${found.household}`}
      intro="You’ve been invited to help look after its plants. You’ll see which ones need care, and the care that everyone logs."
    >
      {problem && <Notice problem>{problemWords(problem)}</Notice>}
      {signedIn ? (
        <>
          <Notice>{`You’re logged in as ${email}. The others in the household will see this address.`}</Notice>
          <Button label="Join" busy={busy} onPress={() => void join()} />
          <Button kind="standard" label="Not now" onPress={start} />
          <Button kind="text" label="Use another account" onPress={() => void signOut()} />
        </>
      ) : (
        <>
          <Button link label="Sign up" onPress={() => router.push('/sign-up')} />
          <Button link kind="standard" label="Log in" onPress={() => router.push('/log-in')} />
        </>
      )}
    </AccountPage>
  );
}
