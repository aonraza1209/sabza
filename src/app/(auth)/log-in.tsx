import { router } from 'expo-router';
import { logIn, resendConfirmation } from '@/lib/auth/actions';
import { useForm } from '@/lib/auth/useForm';
import { logInForm } from '@/lib/auth/validation';
import { AccountPage } from '@/ui/AccountPage';
import { Button } from '@/ui/Button';
import { Field } from '@/ui/Field';
import { Notice } from '@/ui/Notice';

export default function LogIn() {
  const form = useForm(logInForm, { email: '', password: '' }, (v) => logIn(v.email, v.password));
  const email = String(form.field('email').value).trim();
  return (
    <AccountPage title="Log in">
      {form.message && <Notice problem>{form.message}</Notice>}
      {form.failure?.code === 'email_not_confirmed' && (
        <Button
          kind="standard"
          label="Send the link again"
          onPress={async () => {
            await resendConfirmation(email);
            router.push({ pathname: '/check-email', params: { email } });
          }}
        />
      )}
      <Field
        label="Email"
        autoComplete="email"
        inputMode="email"
        autoCapitalize="none"
        {...form.field('email')}
      />
      <Field secret label="Password" autoComplete="current-password" {...form.field('password')} />
      <Button label="Log in" busy={form.busy} onPress={form.submit} />
      <Button
        link
        kind="text"
        label="Forgot your password?"
        onPress={() => router.push('/forgot-password')}
      />
      <Button
        link
        kind="text"
        label="New here? Sign up"
        onPress={() => router.replace('/sign-up')}
      />
    </AccountPage>
  );
}
