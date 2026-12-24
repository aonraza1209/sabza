// Owners invite people with a link that works once.
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useForm } from '@/lib/auth/useForm';
import { useHousehold } from '@/lib/data/HouseholdProvider';
import type { Invitation, Invitations as Found } from '@/lib/data/invitations';
import type { MemberProblem } from '@/lib/data/members';
import { joinPath } from '@/lib/invite';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Button } from '@/ui/Button';
import { Field } from '@/ui/Field';
import { useSay } from '@/ui/Messages';
import { Notice } from '@/ui/Notice';
import { Sheet } from '@/ui/Sheet';
import { Heading, Text } from '@/ui/Text';
import { asFailure, inviteForm, problemWords, untilWords } from './words';

export function Invitations({ household }: { household: string }) {
  const c = useTheme();
  const say = useSay();
  const store = useHousehold();
  const [open, setOpen] = useState<Invitation[]>([]);
  const [problem, setProblem] = useState<MemberProblem | null>(null);
  const [inviting, setInviting] = useState(false);
  const [cancelling, setCancelling] = useState('');

  const show = useCallback((found: Found) => {
    if ('problem' in found) return setProblem(found.problem);
    setProblem(null);
    setOpen(found.invitations);
  }, []);
  useEffect(() => {
    let current = true;
    void store.invitations().then((found) => current && show(found));
    return () => {
      current = false;
    };
  }, [store, show]);

  const cancel = async (invitation: Invitation) => {
    setCancelling(invitation.id);
    const failed = await store.cancelInvitation(invitation.id);
    if (!failed) say(`The invitation for ${invitation.name} was cancelled`);
    show(await store.invitations());
    if (failed) setProblem(failed);
    setCancelling('');
  };
  return (
    <View style={{ gap: space.md }}>
      <Heading level={2}>Invitations</Heading>
      <Text style={{ color: c.muted }}>
        Share the plants with someone at home. They get their own login.
      </Text>
      {problem && <Notice problem>{problemWords(problem)}</Notice>}
      {open.length > 0 && (
        <View role="list" aria-label="Open invitations">
          {open.map((invitation) => (
            <View key={invitation.id} role="listitem" style={[styles.row, { borderColor: c.line }]}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text strong style={{ overflowWrap: 'anywhere' } as object}>
                  {invitation.name}
                </Text>
                <Text style={{ color: c.muted }}>
                  Not joined yet. Works until {untilWords(invitation.expires_at)}.
                </Text>
              </View>
              <Button
                kind="standard"
                label="Cancel"
                about={`invitation for ${invitation.name}`}
                busy={cancelling === invitation.id}
                onPress={() => void cancel(invitation)}
              />
            </View>
          ))}
        </View>
      )}
      <View style={{ alignItems: 'flex-start' }}>
        <Button kind="standard" label="Invite someone" onPress={() => setInviting(true)} />
      </View>
      {inviting && (
        <Invite
          household={household}
          onMade={async () => show(await store.invitations())}
          onClose={() => setInviting(false)}
        />
      )}
    </View>
  );
}

function Invite({
  household,
  onMade,
  onClose,
}: {
  household: string;
  onMade: () => Promise<void>;
  onClose: () => void;
}) {
  const store = useHousehold();
  const [copied, setCopied] = useState('');
  const [made, setMade] = useState<{ name: string; link: string } | null>(null);
  const form = useForm(inviteForm, { name: '' }, async ({ name }) => {
    const result = await store.invite(name);
    if ('problem' in result) return asFailure(result.problem);
    setMade({ name, link: `${window.location.origin}${joinPath(result.token)}` });
    await onMade();
    return null;
  });
  if (!made)
    return (
      <Sheet title="Invite someone" onClose={onClose}>
        {form.message && <Notice problem>{form.message}</Notice>}
        <Field
          label="Who is it for?"
          hint="Only you see this, so you know which invitation is whose."
          autoComplete="off"
          {...form.field('name')}
        />
        <Button label="Make a link" busy={form.busy} onPress={form.submit} />
      </Sheet>
    );

  const text = `Join ${household} on Sabza, to help look after the plants:`;
  const canShare = typeof navigator.share === 'function';
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(made.link);
      setCopied('Link copied.');
    } catch {
      setCopied('Couldn’t copy. Select the link and copy it yourself.');
    }
  };
  // Rejects when someone closes the share menu, which is fine.
  const share = () => navigator.share({ text, url: made.link }).catch(() => undefined);
  return (
    <Sheet title={`Send this to ${made.name}`} onClose={onClose}>
      <Text>
        It works once, for 7 days. Anyone with the link can join your household, so send it only to
        them. You can’t see it again after closing this.
      </Text>
      <Text selectable aria-label="Invitation link" style={{ overflowWrap: 'anywhere' } as object}>
        {made.link}
      </Text>
      {copied !== '' && <Notice>{copied}</Notice>}
      {canShare && <Button label="Share" onPress={() => void share()} />}
      <Button
        kind={canShare ? 'standard' : 'primary'}
        label="Copy link"
        onPress={() => void copy()}
      />
      <Button kind="text" label="Done" onPress={onClose} />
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
