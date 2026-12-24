import { router } from 'expo-router';
import { signUp } from '@/lib/auth/actions';
import { useForm } from '@/lib/auth/useForm';
import { useRobotCheck } from '@/lib/auth/useRobotCheck';
import { MIN_PASSWORD, signUpForm } from '@/lib/auth/validation';
import { AccountPage } from '@/ui/AccountPage';
import { Button } from '@/ui/Button';
import { Field } from '@/ui/Field';
import { Notice } from '@/ui/Notice';

export default function SignUp() {
  const { checked, robotBox } = useRobotCheck();
  const form = useForm(signUpForm, { email: '', password: '' }, async (v) => {
    const failure = await checked((token) => signUp(v.email, v.password, token));
    if (!failure) router.replace({ pathname: '/check-email', params: { email: v.email } });
    return failure;
  });
  return (
    <AccountPage title="Sign up">
      {form.message && <Notice problem>{form.message}</Notice>}
      <Field
        label="Email"
        autoComplete="email"
        inputMode="email"
        autoCapitalize="none"
        {...form.field('email')}
      />
      <Field
        secret
        label="Password"
        hint={`At least ${MIN_PASSWORD} characters. Three or four random words work well.`}
        autoComplete="new-password"
        {...form.field('password')}
      />
      {robotBox}
      <Button label="Sign up" busy={form.busy} onPress={form.submit} />
      <Button
        link
        kind="text"
        label="Already have an account? Log in"
        onPress={() => router.replace('/log-in')}
      />
    </AccountPage>
  );
}
