// Ask the AI about one plant: the notice the first time, the question with a photo, the answer.
import { askQuestion, MAX_QUESTION, type AskProblem } from '@core';
import { useSelector } from '@legendapp/state/react';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, StyleSheet, View } from 'react-native';
import { useHousehold } from '@/lib/data/HouseholdProvider';
import { chooseFile, toPhoto } from '@/lib/data/image';
import type { PlantRow } from '@/lib/data/rows';
import { useOnline } from '@/lib/data/useOnline';
import { useToday } from '@/lib/data/useToday';
import { radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Button } from '@/ui/Button';
import { Field } from '@/ui/Field';
import { useSay } from '@/ui/Messages';
import { Notice } from '@/ui/Notice';
import { Sheet } from '@/ui/Sheet';
import { Text } from '@/ui/Text';
import { agree, hasAgreed } from './agreed';
import { AnswerView } from './AnswerView';
import { factsAbout } from './facts';
import { problemWords } from './words';

/** After these it may have been sent, so trying again uses the same id and isn't charged twice. */
const MAYBE_SENT: readonly AskProblem[] = ['offline', 'busy'];
type Photo = { blob: Blob; url: string };

export function AskSheet({
  plant,
  userId,
  questionId,
  onClose,
}: {
  plant: PlantRow;
  userId: string;
  /** Opens an earlier answer. */
  questionId?: string | undefined;
  onClose: () => void;
}) {
  const [agreed, setAgreed] = useState(() => !!questionId || hasAgreed(userId));
  const [shown, setShown] = useState(questionId);
  const title = `Ask about ${plant.name}`;
  if (!agreed)
    return (
      <Sheet title={title} onClose={onClose}>
        <Text>
          Your question, your photo, and this plant’s details, notes and care log go to Anthropic,
          the company behind Claude. Its AI writes the answer.
        </Text>
        <Text>
          Anthropic keeps them for 30 days, or longer if a safety check flags them. Leave out
          anything private, and people’s faces.
        </Text>
        <Text>The answers can be wrong. Sabza never changes anything by itself.</Text>
        <Button
          label="Agree and continue"
          onPress={() => {
            agree(userId);
            setAgreed(true);
          }}
        />
        <Button kind="standard" label="Cancel" onPress={onClose} />
      </Sheet>
    );
  return (
    <Sheet title={title} onClose={onClose}>
      {shown ? (
        <Shown plant={plant} id={shown} onAgain={() => setShown(undefined)} onClose={onClose} />
      ) : (
        <AskForm plant={plant} onAsked={setShown} />
      )}
    </Sheet>
  );
}

function AskForm({ plant, onAsked }: { plant: PlantRow; onAsked: (id: string) => void }) {
  const c = useTheme();
  const store = useHousehold();
  const say = useSay();
  const online = useOnline();
  const today = useToday();
  const [question, setQuestion] = useState('');
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [opening, setOpening] = useState(false);
  const [photoError, setPhotoError] = useState(false);
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string>();
  const [problem, setProblem] = useState<AskProblem | null>(null);
  /** The question as it was last sent, until it is known how that ended. */
  const last = useRef<{ id: string; question: string; photo: Photo | null; path: string | null }>(null); // prettier-ignore
  const open = useRef(true);
  useEffect(() => {
    open.current = true;
    return () => {
      open.current = false;
    };
  }, []);
  useEffect(() => () => void (photo && URL.revokeObjectURL(photo.url)), [photo]);

  const choose = async () => {
    const file = await chooseFile('image/jpeg,image/png,image/webp');
    if (!file) return;
    setOpening(true);
    const blob = await toPhoto(file);
    setOpening(false);
    setPhotoError(!blob);
    if (!blob) return;
    setPhoto({ blob, url: URL.createObjectURL(blob) });
  };

  const ask = async () => {
    const checked = askQuestion.safeParse(question);
    setError(checked.success ? undefined : checked.error.issues[0]?.message);
    if (!checked.success) return;
    setProblem(null);
    if (!online) return setProblem('offline');
    setAsking(true);
    const words = checked.data;
    if (last.current?.question !== words || last.current.photo !== photo)
      last.current = {
        id: crypto.randomUUID(),
        question: words,
        photo,
        path: photo && (await store.addQuestionPhoto(plant.id, photo.blob)),
      };
    const { id, path } = last.current;
    const facts = factsAbout(
      {
        plant,
        plans: store.plansOf(plant.id),
        fertilisers: store.fertilisers(),
        jobs: store.jobsOf(plant.id),
        care: store.care(),
        log: store.log(plant.id).map((entry) => ({ entry, ownName: store.ownName(entry) })),
        earlier: store.questionsOf(plant.id),
      },
      today,
    );
    const found = await store.ask({
      id,
      plantId: plant.id,
      question: words,
      photoPath: path,
      facts,
    });
    if (found && !MAYBE_SENT.includes(found)) last.current = null;
    if (!open.current) {
      say(found ? `${plant.name}: ${problemWords(found, new Date())}` : `${plant.name}: your answer is on its page`); // prettier-ignore
      return;
    }
    setAsking(false);
    if (found) setProblem(found);
    else onAsked(id);
  };

  if (asking)
    return (
      <View role="status" style={styles.waiting}>
        <ActivityIndicator color={c.primary} aria-hidden />
        <Text strong>Looking into it…</Text>
        <Text style={{ textAlign: 'center' }}>
          This can take up to a minute. You can close this, and the answer will be on the plant’s
          page.
        </Text>
      </View>
    );
  return (
    <>
      <Field
        label="Your question"
        multiline
        maxLength={MAX_QUESTION}
        placeholder="Why are the lower leaves turning yellow?"
        value={question}
        onChangeText={setQuestion}
        error={error}
      />
      {photo && (
        <Image
          source={{ uri: photo.url }}
          aria-label="Your photo"
          style={styles.photo}
          resizeMode="cover"
        />
      )}
      <View style={styles.row}>
        <Button
          kind="standard"
          label={photo ? 'Change photo' : 'Add a photo'}
          busy={opening}
          onPress={() => void choose()}
        />
        {photo && <Button kind="text" label="Remove photo" onPress={() => setPhoto(null)} />}
      </View>
      {photoError && (
        <Notice problem>That photo can’t be opened here. Choose a JPG, PNG or WebP picture.</Notice>
      )}
      {problem && <Notice problem>{problemWords(problem, new Date())}</Notice>}
      <Button label={problem ? 'Try again' : 'Ask'} onPress={() => void ask()} />
    </>
  );
}

function Shown({
  plant,
  id,
  onAgain,
  onClose,
}: {
  plant: PlantRow;
  id: string;
  onAgain: () => void;
  onClose: () => void;
}) {
  const c = useTheme();
  const store = useHousehold();
  const say = useSay();
  const today = useToday();
  const asked = useSelector(() => store.questionsOf(plant.id).find((q) => q.id === id));
  if (!asked)
    return (
      <View role="status" style={styles.waiting}>
        <ActivityIndicator color={c.primary} aria-hidden />
        <Text strong>Fetching the answer…</Text>
      </View>
    );
  return (
    <>
      <AnswerView plant={plant} asked={asked} today={today} />
      <View style={styles.row}>
        {!plant.archived_at && (
          <Button kind="standard" label="Ask something else" onPress={onAgain} />
        )}
        <Button
          kind="text"
          label="Delete question"
          onPress={() => {
            onClose();
            store.removeQuestion(id);
            say('Question deleted', () => store.restoreQuestion(id));
          }}
        />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  waiting: { alignItems: 'center', gap: space.sm, paddingVertical: space.xl },
  photo: { width: '100%', height: 200, borderRadius: radius.md },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});
