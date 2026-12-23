// Create two users in two different orgs for a security/pentest run against a LOCAL or TEST project.
// Refuses to run against production. Usage: node scripts/seed-attackers.mjs
import { createClient } from '@supabase/supabase-js';

const url = process.env.SUPABASE_URL ?? process.env.EXPO_PUBLIC_SUPABASE_URL;
const anon = process.env.SUPABASE_ANON_KEY ?? process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const PROD_REFS = (process.env.PROD_SUPABASE_REFS ?? '').split(',').filter(Boolean);

if (!url || !anon) throw new Error('Set SUPABASE_URL and SUPABASE_ANON_KEY');
if (PROD_REFS.some((ref) => url.includes(ref)))
  throw new Error(`REFUSING: ${url} looks like production`);

const sb = createClient(url, anon);
for (const [email, org] of [
  ['a@test.local', 'Org A'],
  ['b@test.local', 'Org B'],
]) {
  const pass = 'Test-' + Math.random().toString(36).slice(2, 10) + '!A1';
  const { data, error } = await sb.auth.signUp({ email, password: pass });
  if (error) {
    console.error(email, error.message);
    continue;
  }
  await sb.auth.signInWithPassword({ email, password: pass });
  const { error: rpcErr } = await sb.rpc('create_org', { p_name: org });
  console.log(
    `${email}  pass=${pass}  org=${org}  ${rpcErr ? 'RPC FAILED: ' + rpcErr.message : 'ok'}`,
  );
  await sb.auth.signOut();
}
console.log('Done. Give these two logins to the pentest run; never use prod.');
