import { createHousehold } from '@/lib/auth/actions';
import { Only } from '@/lib/auth/Only';
import { useSession } from '@/lib/auth/session';
import { useForm } from '@/lib/auth/useForm';
import { householdForm } from '@/lib/auth/validation';
import { AccountPage } from '@/ui/AccountPage';
import { Button } from '@/ui/Button';
import { Field } from '@/ui/Field';
import { Notice } from '@/ui/Notice';

export default function Household() {
  return (
    <Only when="no-household">
      <HouseholdForm />
    </Only>
  );
}

function HouseholdForm() {
  const { reload, signOut } = useSession();
  const form = useForm(householdForm, { name: 'Home' }, async ({ name }) => {
    const failure = await createHousehold(name);
    if (!failure) await reload();
    return failure;
  });
  return (
    <AccountPage
      title="Name your household"
      intro="Everyone you invite later shares the same plants and log."
    >
      {form.message && <Notice problem>{form.message}</Notice>}
      <Field label="Household name" autoComplete="off" {...form.field('name')} />
      <Button label="Continue" busy={form.busy} onPress={form.submit} />
      <Button kind="text" label="Log out" onPress={() => void signOut()} />
    </AccountPage>
  );
}
