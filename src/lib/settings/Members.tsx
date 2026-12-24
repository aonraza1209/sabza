// Who is in the household. Owners change roles and remove people; anyone can leave.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSession } from '@/lib/auth/session';
import { useHousehold, useUserId } from '@/lib/data/HouseholdProvider';
import type { Member, MemberProblem, Role } from '@/lib/data/members';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Button } from '@/ui/Button';
import { Choice } from '@/ui/Choice';
import { useSay } from '@/ui/Messages';
import { Notice } from '@/ui/Notice';
import { Sheet } from '@/ui/Sheet';
import { Heading, Text } from '@/ui/Text';
import { nameOf, problemWords, ROLE_NAMES } from './words';

/** `members` is null while they load. */
export function Members({
  members,
  problem,
  reload,
}: {
  members: readonly Member[] | null;
  problem: MemberProblem | null;
  reload: () => Promise<void>;
}) {
  const c = useTheme();
  const userId = useUserId();
  const [changing, setChanging] = useState<Member | null>(null);
  const [leaving, setLeaving] = useState(false);
  const me = members?.find((m) => m.user_id === userId);
  const alone = members?.length === 1;
  return (
    <View style={{ gap: space.md }}>
      <Heading level={2}>Members</Heading>
      {problem ? (
        <View style={{ gap: space.md, alignItems: 'flex-start' }}>
          <Text role="alert">{problemWords(problem)}</Text>
          <Button kind="standard" label="Try again" onPress={() => void reload()} />
        </View>
      ) : !members ? (
        <Text style={{ color: c.muted }}>Loading…</Text>
      ) : (
        <>
          <Text style={{ color: c.muted }}>
            {alone
              ? 'Only you are in this household.'
              : 'Everyone can look after the plants. Owners can also change this page.'}
          </Text>
          <View role="list">
            {members.map((member) => (
              <View key={member.id} role="listitem" style={[styles.row, { borderColor: c.line }]}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text strong style={{ overflowWrap: 'anywhere' } as object}>
                    {nameOf(member)}
                  </Text>
                  <Text style={{ color: c.muted }}>
                    {ROLE_NAMES[member.role]}
                    {member === me ? ', you' : ''}
                  </Text>
                </View>
                {me?.role === 'owner' && member !== me && (
                  <Button
                    kind="standard"
                    label="Change"
                    about={nameOf(member)}
                    onPress={() => setChanging(member)}
                  />
                )}
              </View>
            ))}
          </View>
          {me && !alone && (
            <View style={{ alignItems: 'flex-start' }}>
              <Button kind="standard" label="Leave household" onPress={() => setLeaving(true)} />
            </View>
          )}
        </>
      )}
      {changing && (
        <ChangeMember member={changing} reload={reload} onClose={() => setChanging(null)} />
      )}
      {leaving && me && members && (
        <Leave
          me={me}
          onlyOwner={me.role === 'owner' && members.filter((m) => m.role === 'owner').length === 1}
          onClose={() => setLeaving(false)}
        />
      )}
    </View>
  );
}

/** Runs one request at a time, and keeps its problem to show. */
function useRequest() {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<MemberProblem | null>(null);
  const run = async (ask: () => Promise<MemberProblem | null>, then: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    setProblem(null);
    const found = await ask();
    if (!found) return then();
    setProblem(found);
    setBusy(false);
  };
  return { busy, problem: problem && <Notice problem>{problemWords(problem)}</Notice>, run };
}

function ChangeMember({
  member,
  reload,
  onClose,
}: {
  member: Member;
  reload: () => Promise<void>;
  onClose: () => void;
}) {
  const say = useSay();
  const store = useHousehold();
  const { busy, problem, run } = useRequest();
  const [role, setRole] = useState<Role>(member.role);
  const [removing, setRemoving] = useState(false);
  const name = nameOf(member);
  const done = (message: string) => async () => {
    onClose();
    say(message);
    await reload();
  };
  const save = () =>
    role === member.role
      ? onClose()
      : void run(
          () => store.changeRole(member.id, role),
          done(`${name} is now ${role === 'owner' ? 'an owner' : 'a member'}`),
        );
  const remove = () => void run(() => store.removeMember(member.id), done(`${name} was removed`));

  if (removing)
    return (
      <Sheet title="Remove from household?" onClose={onClose}>
        {problem}
        <Text>
          {name} will no longer see your plants or log care. What they logged stays. To come back,
          they would need a new invitation.
        </Text>
        <Button label="Keep them" onPress={onClose} />
        <Button kind="standard" label="Remove" about={name} busy={busy} onPress={remove} />
      </Sheet>
    );
  return (
    <Sheet title={name} onClose={onClose}>
      {problem}
      <Choice<Role>
        label="Role"
        options={[
          ['member', ROLE_NAMES.member],
          ['owner', ROLE_NAMES.owner],
        ]}
        value={role}
        onChange={setRole}
      />
      <Text>
        {role === 'owner'
          ? 'Looks after the plants, and can change the household and its members, including you.'
          : 'Looks after the plants, but can’t change the household or its members.'}
      </Text>
      <Button label="Save" busy={busy} onPress={save} />
      <Button kind="text" label="Remove from household" onPress={() => setRemoving(true)} />
    </Sheet>
  );
}

function Leave({
  me,
  onlyOwner,
  onClose,
}: {
  me: Member;
  onlyOwner: boolean;
  onClose: () => void;
}) {
  const store = useHousehold();
  const { reload } = useSession();
  const { busy, problem, run } = useRequest();
  if (onlyOwner)
    return (
      <Sheet title="You’re the only owner" onClose={onClose}>
        <Text>
          Make someone else an owner before you leave, so the household can still be managed.
        </Text>
        <Button label="OK" onPress={onClose} />
      </Sheet>
    );
  const leave = () =>
    void run(
      () => store.removeMember(me.id),
      async () => {
        await store.clearDevice();
        await reload();
      },
    );
  return (
    <Sheet title="Leave this household?" onClose={onClose}>
      {problem}
      {store.unsent() > 0 && (
        <Notice problem>
          Some changes haven’t been sent yet. If you leave now, they’ll be lost.
        </Notice>
      )}
      <Text>
        You will no longer see its plants or log care. What you logged stays. To come back, you
        would need a new invitation.
      </Text>
      <Button label="Stay" onPress={onClose} />
      <Button kind="standard" label="Leave" busy={busy} onPress={leave} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: 72,
    paddingVertical: 12,
    borderTopWidth: 1,
  },
});
