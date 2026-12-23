-- Generic guard: every base table in public (except opt-outs) must have RLS enabled
-- and an org_id column. A new table that forgets either fails CI here.
begin;
select plan(2);

-- Tables intentionally without a tenant id (none yet). Add names here with a reason.
create temp table _rls_optout (name text) on commit drop;
insert into _rls_optout values ('orgs'); -- the tenant root: its id IS the tenant key

select is(
  (select coalesce(array_agg(c.relname order by c.relname), '{}')
   from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'r'
     and c.relrowsecurity = false),
  '{}'::name[],
  'every public table has RLS enabled'
);

select is(
  (select coalesce(array_agg(c.relname order by c.relname), '{}')
   from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'r'
     and c.relname not in (select name from _rls_optout)
     and not exists (
       select 1 from information_schema.columns col
       where col.table_schema = 'public' and col.table_name = c.relname
         and col.column_name = 'org_id')),
  '{}'::name[],
  'every public table has an org_id tenant column'
);

select * from finish();
rollback;
