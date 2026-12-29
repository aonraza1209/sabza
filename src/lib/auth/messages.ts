// Supabase's errors in plain words. Matched by code, because the wording can change.
export interface AuthFailure {
  code?: string | undefined;
  status?: number | undefined;
  name?: string | undefined;
}

const BY_CODE: Record<string, string> = {
  invalid_credentials: 'That email and password don’t match. Check both, or reset your password.',
  email_not_confirmed: 'Confirm your email first. Open the link we sent you.',
  weak_password: 'That password is too easy to guess or has appeared in a data leak. Choose another.', // prettier-ignore
  same_password: 'That’s already your password. Choose a new one.',
  over_email_send_rate_limit: 'Too many emails have been sent. Wait an hour, then try again.',
  over_request_rate_limit: 'Too many tries. Wait a few minutes, then try again.',
  email_address_not_authorized: 'We can’t send email to that address yet. Ask the person who runs Sabza.', // prettier-ignore
  email_address_invalid: 'We can’t send email to that address. Check it, or use another.',
  captcha_failed: 'We couldn’t check that you’re not a robot. Reload the page and try again. If you block ads or scripts, allow them here.', // prettier-ignore
  robot_box: 'Tick the box above the button, then try again.',
  signup_disabled: 'New accounts are closed at the moment.',
  other_account: 'That link is for another account, so you’re still logged in to this one. To use the other account, log out first.', // prettier-ignore
  otp_expired: 'That link has expired or was already used. Ask for a new one.',
};

export const isOffline = (e: AuthFailure) => e.name === 'AuthRetryableFetchError' || e.status === 0;

export function authMessage(error: AuthFailure): string {
  if (isOffline(error)) return 'Can’t reach Sabza. Check your connection and try again.';
  return (error.code && BY_CODE[error.code]) || 'Something went wrong. Try again in a moment.';
}
