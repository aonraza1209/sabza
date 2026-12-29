# Accounts

Email and password, through Supabase Auth. Code in `src/lib/auth`, screens in `src/app`.

- `useSession()` says who is signed in. `<Only when="...">` keeps each screen to the right people and redirects everyone else. This is for convenience: the database's access rules are what protect the data.
- **Opens offline.** The household's name and id are remembered on the device, without password or token. The login is checked behind it.
- **Email links** work in any browser (implicit flow), because phones often open them in a different one. A link never replaces another account that is logged in: the person stays where they are and is told why.
- **No hints.** Sign-up and reset give the same answer whether or not an address has an account.
- **Left or removed from a household:** the next check of the login deletes this device's copy and asks for a new household.
- **Invitations.** `/join?i=<token>` works signed in or not. The token is kept on the device until it is used, refused or put aside (`src/lib/invite.ts`), and goes along in the email that confirms an account, because phones often open that in another browser. An account can be in one household.
- **A login that ended elsewhere**, for example because the password was changed, clears this device's copy too. If changes haven't been sent, the copy stays and they are sent at the next login.
- **Logging out** clears this device's copy of the data and leaves other devices signed in. It warns if changes haven't been sent.
- **Robot check.** Sign-up, login, reset and "send it again" go through `useRobotCheck` (Cloudflare Turnstile), because Supabase wants a token for each. A token works once. Most people never see it; some tick a box. Without `EXPO_PUBLIC_TURNSTILE_SITE_KEY` the app sends no token.
- **Leaked passwords.** New passwords are looked up in Pwned Passwords (`leaked.ts`), because Supabase's own check needs its paid plan. If the list can't be reached, the password is allowed.
- Passwords need 10 characters: `MIN_PASSWORD` and Supabase's own setting must match.

## Supabase settings, each project

- Authentication > URL Configuration: Site URL is the app's address. Redirect URLs include that address followed by `/**`.
- Authentication > Sign In / Providers > Email: confirm email on, minimum password length 10.
- Email: Resend, through custom SMTP, from `sabza@aonbuilds.com`. Supabase's own sender only reaches members of your Supabase team, and only two an hour.
- Bot and Abuse Protection: CAPTCHA protection on, with Turnstile's secret key. Turn it on only when the live app was built with the site key, or nobody can log in. To undo, turn it off again.
- The site key is public. It is a build variable in Cloudflare, `EXPO_PUBLIC_TURNSTILE_SITE_KEY`. The widget allows `sabza.aonbuilds.com` and `aonraza235.workers.dev`, which covers the previews.
