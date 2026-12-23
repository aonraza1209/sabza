import { setNewPassword } from '@/lib/auth/actions';
import { Only } from '@/lib/auth/Only';
import { useSession } from '@/lib/auth/session';
import { useForm } from '@/lib/auth/useForm';
import { MIN_PASSWORD, passwordForm } from '@/lib/auth/validation';
import { AccountPage } from '@/ui/AccountPage';
import { Button } from '@/ui/Button';
import { Field } from '@/ui/Field';
import { Notice } from '@/ui/Notice';

export default function NewPassword() {
  return (
    <Only when="new-password">
      <NewPasswordForm />
    </Only>
  );
}

function NewPasswordForm() {
  const { reload } = useSession();
  const form = useForm(passwordForm, { password: '' }, async ({ password }) => {
    const failure = await setNewPassword(password);
    if (!failure) await reload();
    return failure;
  });
  return (
    <AccountPage title="Choose a new password">
      {form.message && <Notice problem>{form.message}</Notice>}
      <Field
        secret
        label="New password"
        hint={`At least ${MIN_PASSWORD} characters. Three or four random words work well.`}
        autoComplete="new-password"
        {...form.field('password')}
      />
      <Button label="Save and continue" busy={form.busy} onPress={form.submit} />
    </AccountPage>
  );
}
