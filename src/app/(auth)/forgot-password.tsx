import { router } from 'expo-router';
import { sendPasswordReset } from '@/lib/auth/actions';
import { useForm } from '@/lib/auth/useForm';
import { useRobotCheck } from '@/lib/auth/useRobotCheck';
import { emailForm } from '@/lib/auth/validation';
import { AccountPage } from '@/ui/AccountPage';
import { Button } from '@/ui/Button';
import { Field } from '@/ui/Field';
import { Notice } from '@/ui/Notice';

export default function ForgotPassword() {
  const { checked, robotBox } = useRobotCheck();
  const form = useForm(emailForm, { email: '' }, async ({ email }) => {
    const failure = await checked((token) => sendPasswordReset(email, token));
    if (!failure) router.replace({ pathname: '/check-email', params: { email, reset: '1' } });
    return failure;
  });
  return (
    <AccountPage
      title="Reset your password"
      intro="Enter your email and we’ll send a link to choose a new one."
    >
      {form.message && <Notice problem>{form.message}</Notice>}
      <Field
        label="Email"
        autoComplete="email"
        inputMode="email"
        autoCapitalize="none"
        {...form.field('email')}
      />
      {robotBox}
      <Button label="Send the link" busy={form.busy} onPress={form.submit} />
      <Button link kind="text" label="Back to log in" onPress={() => router.replace('/log-in')} />
    </AccountPage>
  );
}
