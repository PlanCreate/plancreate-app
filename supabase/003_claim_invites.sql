-- Link any invitations sent to my email to my login (covers people who already had a login).
create or replace function public.claim_invites() returns int
language plpgsql security definer set search_path = '' as $$
declare em text; n int;
begin
  if (select auth.uid()) is null then return 0; end if;
  em := lower(coalesce((select auth.jwt()) ->> 'email', ''));
  if em = '' then return 0; end if;
  update public.members set user_id = (select auth.uid()) where lower(email) = em and user_id is null;
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function public.claim_invites() from public, anon;
grant execute on function public.claim_invites() to authenticated;
