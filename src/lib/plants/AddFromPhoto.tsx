// Add a plant from a photo: the notice, the photo, which plant it is, and then the drafted plan.
import {
  plantName,
  speciesName,
  type AiPlan,
  type AskProblem,
  type Found,
  type LightLevel,
  type Match,
} from '@core';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, View } from 'react-native';
import { agree, hasAgreed } from '@/lib/ask/agreed';
import { MAYBE_SENT } from '@/lib/ask/words';
import { useHousehold } from '@/lib/data/HouseholdProvider';
import { chooseFile, toBase64, toPhoto } from '@/lib/data/image';
import type { NewPlantReply } from '@/lib/data/questions';
import { useOnline } from '@/lib/data/useOnline';
import { radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Button } from '@/ui/Button';
import { Field } from '@/ui/Field';
import { Notice } from '@/ui/Notice';
import { Sheet } from '@/ui/Sheet';
import { Text } from '@/ui/Text';
import { DraftReview } from './DraftReview';
import { SpotChoice } from './LightForm';
import { CHECK_WORDS, doubtWords, photoProblemWords, sureWords, unclearWords } from './photoWords';

type Photo = { blob: Blob; url: string };
/** One of the names, or one typed by the person. */
type Pick = Match | 'other' | null;

interface Props {
  userId: string;
  onClose: () => void;
  onAdded: (id: string) => void;
  onUndoAdd: () => void;
}

export function AddFromPhoto({ userId, ...done }: Props) {
  const [agreed, setAgreed] = useState(() => hasAgreed('new-plant', userId));
  if (agreed) return <Steps {...done} />;
  return (
    <Sheet title="Add a plant from a photo" onClose={done.onClose}>
      <Text>
        Your photo goes to Anthropic, the company behind Claude, and to Pl@ntNet, a plant
        identification service. The plant’s name and light then go to Anthropic, whose AI drafts the
        care plan.
      </Text>
      <Text>
        Anthropic keeps them for 30 days, or longer if a safety check flags them. Pl@ntNet says it
        doesn’t keep photos. Leave out people’s faces and anything private.
      </Text>
      <Text>The answers can be wrong. Nothing is saved until you have checked it.</Text>
      <Button
        label="Agree and continue"
        onPress={() => {
          agree('new-plant', userId);
          setAgreed(true);
        }}
      />
      <Button kind="standard" label="Cancel" onPress={done.onClose} />
    </Sheet>
  );
}

function Steps(done: Omit<Props, 'userId'>) {
  const c = useTheme();
  const store = useHousehold();
  const online = useOnline();
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [photoError, setPhotoError] = useState(false);
  const [found, setFound] = useState<Found | null>(null);
  const [pick, setPick] = useState<Pick>(null);
  const [typed, setTyped] = useState('');
  const [light, setLight] = useState<LightLevel | ''>('');
  const [plan, setPlan] = useState<{ plan: AiPlan; species: string } | null>(null);
  const [waiting, setWaiting] = useState<'photo' | 'names' | 'plan' | null>(null);
  const [problem, setProblem] = useState<string>();
  const [nameError, setNameError] = useState<string>();
  /** The last request, until it is known how it ended. */
  const last = useRef<{ about: unknown[]; id: string } | null>(null);
  const open = useRef(true);
  useEffect(() => {
    open.current = true;
    return () => {
      open.current = false;
    };
  }, []);
  useEffect(() => () => void (photo && URL.revokeObjectURL(photo.url)), [photo]);

  /** Sends a request. The same one again keeps its id, so it is never charged twice. */
  const send = async <T,>(
    about: unknown[],
    request: (id: string) => Promise<NewPlantReply<T>>,
  ): Promise<T | null> => {
    const fail = (why: AskProblem) => {
      setProblem(photoProblemWords(why, new Date()));
      return null;
    };
    setProblem(undefined);
    if (!online) return fail('offline');
    if (!last.current?.about.every((part, i) => part === about[i]))
      last.current = { about, id: crypto.randomUUID() };
    const reply = await request(last.current!.id);
    if (!open.current) return null;
    if (!('problem' in reply)) return reply.result;
    if (!MAYBE_SENT.includes(reply.problem)) last.current = null;
    return fail(reply.problem);
  };

  const identify = async (of: Photo) => {
    setWaiting('names');
    const names = await send([of], async (id) =>
      store.identifyPlant({ id, photo: await toBase64(of.blob) }),
    );
    if (!open.current) return;
    setWaiting(null);
    if (!names) return;
    setFound(names);
    // Only a name that both services agree on is chosen beforehand.
    setPick(names.check === 'agree' ? names.matches[0]! : names.matches.length ? null : 'other');
  };
  const choose = async () => {
    const file = await chooseFile('image/jpeg,image/png,image/webp');
    if (!file) return;
    setWaiting('photo');
    const blob = await toPhoto(file);
    if (!open.current) return;
    setWaiting(null);
    setPhotoError(!blob);
    if (!blob) return;
    const next = { blob, url: URL.createObjectURL(blob) };
    setPhoto(next);
    setFound(null);
    await identify(next);
  };
  const draft = async () => {
    const checked = pick === 'other' ? plantName.safeParse(typed) : null;
    setNameError(checked && !checked.success ? checked.error.issues[0]!.message : undefined);
    if (!pick || (checked && !checked.success)) return;
    const name = pick === 'other' ? checked!.data! : pick.common;
    const scientific = pick === 'other' ? '' : pick.scientific;
    setWaiting('plan');
    const made = await send([name, scientific, light], (id) =>
      store.draftPlan({ id, name, scientific, light: light || null }),
    );
    if (!open.current) return;
    setWaiting(null);
    if (!made) return;
    if (made.known)
      return setPlan({ plan: made, species: pick === 'other' ? name : speciesName(pick) });
    setProblem(`Sabza’s AI doesn’t know a plant called ${name}. Check the spelling, or try its scientific name.`); // prettier-ignore
  };

  if (waiting === 'names' || waiting === 'plan')
    return (
      <Sheet title="Add a plant from a photo" onClose={done.onClose}>
        <View role="status" style={styles.waiting}>
          <ActivityIndicator color={c.primary} aria-hidden />
          <Text strong>
            {waiting === 'names' ? 'Finding out which plant it is…' : 'Drafting its care plan…'}
          </Text>
          <Text style={{ textAlign: 'center' }}>
            This can take up to a minute. Keep this window open.
          </Text>
        </View>
      </Sheet>
    );
  if (plan && photo)
    return (
      <Sheet title="Check the care plan" onClose={done.onClose}>
        <DraftReview
          {...plan}
          light={light}
          photo={photo}
          doubt={doubtWords(found, pick === 'other' ? null : pick)}
          onBack={() => setPlan(null)}
          {...done}
        />
      </Sheet>
    );

  const again = (
    <Button
      kind={photo ? 'standard' : 'primary'}
      label={photo ? 'Use another photo' : 'Choose a photo'}
      busy={waiting === 'photo'}
      onPress={() => void choose()}
    />
  );
  return (
    <Sheet title={found ? 'Which plant is it?' : 'Add a plant from a photo'} onClose={done.onClose}>
      {photo ? (
        <Image
          source={{ uri: photo.url }}
          aria-label="Your photo"
          style={styles.photo}
          resizeMode="cover"
        />
      ) : (
        <Text>
          Take or choose a photo in daylight, with a few whole leaves in it. One plant at a time.
        </Text>
      )}
      {photoError && (
        <Notice problem>That photo can’t be opened here. Choose a JPG, PNG or WebP picture.</Notice>
      )}
      {!found && (
        <>
          {problem && <Notice problem>{problem}</Notice>}
          {photo && problem && <Button label="Try again" onPress={() => void identify(photo)} />}
          {again}
        </>
      )}
      {found && (
        <>
          {found.matches.length ? (
            <>
              <Notice problem={found.check === 'differ'}>{CHECK_WORDS[found.check]}</Notice>
              <View role="radiogroup" aria-label="Which plant is it?" style={{ gap: space.sm }}>
                {found.matches.map((match) => (
                  <Option
                    key={match.scientific}
                    chosen={pick === match}
                    onPress={() => setPick(match)}
                    title={match.common}
                    lines={[match.scientific, match.why, sureWords(match)]}
                  />
                ))}
                <Option
                  chosen={pick === 'other'}
                  onPress={() => setPick('other')}
                  title="Something else"
                  lines={['Type its name yourself']}
                />
              </View>
            </>
          ) : (
            <>
              <Notice problem>{unclearWords(found)}</Notice>
              {again}
              <Text>Or type the name, if you know it:</Text>
            </>
          )}
          {pick === 'other' && (
            <Field
              label="The plant’s name"
              hint="Such as snake plant"
              autoComplete="off"
              value={typed}
              onChangeText={setTyped}
              error={nameError}
            />
          )}
          {pick && <SpotChoice value={light} onChange={setLight} />}
          {problem && <Notice problem>{problem}</Notice>}
          {pick && <Button label="Draft a care plan" onPress={() => void draft()} />}
          {found.matches.length > 0 && again}
        </>
      )}
    </Sheet>
  );
}

function Option({
  chosen,
  onPress,
  title,
  lines,
}: {
  chosen: boolean;
  onPress: () => void;
  title: string;
  lines: readonly string[];
}) {
  const c = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <Pressable
      role="radio"
      aria-checked={chosen}
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={[
        styles.option,
        { borderColor: chosen ? c.primary : c.field, borderWidth: chosen ? 2 : 1, padding: chosen ? 11 : 12 }, // prettier-ignore
        chosen && { backgroundColor: c.surface },
        focused && { outlineColor: c.text, outlineStyle: 'solid', outlineWidth: 3, outlineOffset: 2 }, // prettier-ignore
      ]}
    >
      <View style={[styles.dot, { borderColor: chosen ? c.primary : c.field }]}>
        {chosen && <View style={[styles.full, { backgroundColor: c.primary }]} />}
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text strong>{title}</Text>
        {lines.filter(Boolean).map((line) => (
          <Text key={line} style={{ color: c.muted }}>
            {line}
          </Text>
        ))}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  waiting: { alignItems: 'center', gap: space.sm, paddingVertical: space.xl },
  photo: { width: '100%', height: 200, borderRadius: radius.md },
  option: { flexDirection: 'row', gap: space.md, borderRadius: radius.md },
  dot: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, marginTop: 2, alignItems: 'center', justifyContent: 'center' }, // prettier-ignore
  full: { width: 10, height: 10, borderRadius: 5 },
});
