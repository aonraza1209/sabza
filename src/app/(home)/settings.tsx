// The household, the people in it, and the way out.
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { LogOut } from '@/lib/auth/LogOut';
import { useSession } from '@/lib/auth/session';
import { useHousehold, useUserId } from '@/lib/data/HouseholdProvider';
import { InstallSettings } from '@/lib/install/Install';
import { HouseholdSettings } from '@/lib/settings/HouseholdSettings';
import { Invitations } from '@/lib/settings/Invitations';
import { Members } from '@/lib/settings/Members';
import { breakpoint, space } from '@/theme/tokens';
import { Hero } from '@/ui/Hero';
import { Page } from '@/ui/Page';

export default function Settings() {
  const store = useHousehold();
  const userId = useUserId();
  const { session } = useSession();
  const [found, setFound] = useState<Awaited<ReturnType<typeof store.members>> | null>(null);
  useEffect(() => {
    let current = true;
    void store.members().then((now) => current && setFound(now));
    return () => {
      current = false;
    };
  }, [store]);
  const members = found && 'members' in found ? found.members : null;
  const problem = found && 'problem' in found ? found.problem : null;

  if (session.status !== 'ready') return null;
  const owner = members?.find((m) => m.user_id === userId)?.role === 'owner';
  return (
    <Page header={<Hero title="Settings" />}>
      <View style={{ width: '100%', maxWidth: breakpoint.phone, gap: space.xl }}>
        <HouseholdSettings home={session.home} owner={owner} />
        <Members
          members={members}
          problem={problem}
          reload={async () => setFound(await store.members())}
        />
        {owner && <Invitations household={session.home.name} />}
        <InstallSettings />
        <LogOut />
      </View>
    </Page>
  );
}
