# Accounts

Email and password, through Supabase Auth. Code in `src/lib/auth`, screens in `src/app`.

- `useSession()` says who is signed in. `<Only when="...">` keeps each screen to the right people and redirects everyone else. This is for convenience: the database's access rules are what protect the data.
- **Opens offline.** The household's name and id are remembered on the device, without password or token. The login is checked behind it.
- **Email links** work in any browser (implicit flow), because phones often open them in a different one.
- **No hints.** Sign-up and reset give the same answer whether or not an address has an account.
- **Left or removed from a household:** the next check of the login deletes this device's copy and asks for a new household.
- **Logging out** clears this device's copy of the data and leaves other devices signed in. It warns if changes haven't been sent.
- Passwords need 10 characters: `MIN_PASSWORD` and Supabase's own setting must match.

## Supabase settings, each project

- Authentication > URL Configuration: Site URL is the app's address. Redirect URLs include that address followed by `/**`.
- Authentication > Sign In / Providers > Email: confirm email on, minimum password length 10.
- Supabase's own email sender only reaches members of your Supabase team, and only two an hour. Add an SMTP provider before inviting anyone.
