// What people may type in the account forms, and the message shown when it won't do.
import { z } from 'zod';

export const MIN_PASSWORD = 10; // Keep in step with Supabase: minimum_password_length

const email = z.string().trim().toLowerCase().pipe(z.email('Enter an email address, like name@example.com.')); // prettier-ignore
const newPassword = z.string().min(MIN_PASSWORD, `Use at least ${MIN_PASSWORD} characters.`).max(72, 'Use 72 characters or fewer.'); // prettier-ignore

export const logInForm = z.object({ email, password: z.string().min(1, 'Enter your password.') });
export const signUpForm = z.object({ email, password: newPassword });
export const emailForm = z.object({ email });
export const passwordForm = z.object({ password: newPassword });
export const householdForm = z.object({
  name: z.string().trim().min(1, 'Name your household.').max(60, 'Use 60 characters or fewer.'),
});

/** The first problem with each field. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) out[String(issue.path[0])] ??= issue.message;
  return out;
}
