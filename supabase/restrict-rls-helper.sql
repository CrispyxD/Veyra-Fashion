-- Run once in the Supabase SQL editor. The event trigger remains enabled.
begin;
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
commit;
