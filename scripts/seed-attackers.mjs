// Create two users in two different households, for a security test of a LOCAL Supabase.
// Refuses any other address. Usage, after `supabase start` (`supabase status` shows the two keys):
//   SUPABASE_ANON_KEY=... SUPABASE_SECRET_KEY=... npm run seed:attackers
import { randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

const url = process.env.SUPABASE_URL ?? 'http://127.0.0.1:54321';
const anon = process.env.SUPABASE_ANON_KEY;
const secret = process.env.SUPABASE_SECRET_KEY;

if (!['127.0.0.1', 'localhost'].includes(new URL(url).hostname))
  throw new Error(`REFUSING: ${url} is not a local Supabase`);
if (!anon || !secret) throw new Error('Set SUPABASE_ANON_KEY and SUPABASE_SECRET_KEY');

const options = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = createClient(url, secret, options);
for (const name of ['a', 'b']) {
  const user = { email: `${name}-${randomUUID()}@test.local`, password: randomUUID() };
  const made = await admin.auth.admin.createUser({ ...user, email_confirm: true }); // no email needed
  if (made.error) throw made.error;
  const client = createClient(url, anon, options);
  await client.auth.signInWithPassword(user);
  const { data: org, error } = await client.rpc('create_org', { p_name: `Household ${name}` });
  if (error) throw error;
  await client.from('plants').insert({ org_id: org, name: `Plant ${name}` });
  console.log(`${user.email}  password=${user.password}  household=${org}`);
}
console.log('Done. Give the test these two logins, and never the secret key.');
