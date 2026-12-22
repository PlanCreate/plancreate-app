-- Who-am-I helpers. SECURITY DEFINER so policies can call them without recursing through RLS.
create or replace function public.my_member(o uuid) returns public.members
language sql stable security definer set search_path = '' as $$
  select m from public.members m where m.org_id = o and m.user_id = (select auth.uid()) limit 1
$$;

create or replace function public.is_member(o uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.members m where m.org_id = o and m.user_id = (select auth.uid()))
$$;

create or replace function public.is_admin(o uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.members m where m.org_id = o and m.user_id = (select auth.uid()) and m.is_admin)
$$;

-- Media team: admins, managers, and anyone marked as on the team.
create or replace function public.is_staff(o uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.members m where m.org_id = o and m.user_id = (select auth.uid())
                 and (m.is_admin or m.is_manager or m.is_team))
$$;

create or replace function public.is_boss(o uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.members m where m.org_id = o and m.user_id = (select auth.uid())
                 and (m.is_admin or m.is_manager))
$$;

create or replace function public.my_member_id(o uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select m.id from public.members m where m.org_id = o and m.user_id = (select auth.uid()) limit 1
$$;

-- Confirmed in this ministry (ministry users only see their own).
create or replace function public.in_ministry(mid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.ministry_members mm join public.members m on m.id = mm.member_id
                 where mm.ministry_id = mid and mm.status = 'confirmed' and m.user_id = (select auth.uid()))
$$;

-- Money: admins always; managers or the whole team if the account allows; ministry users see their own budget when credits are on.
create or replace function public.sees_money(o uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.members m join public.orgs g on g.id = m.org_id
                 where m.org_id = o and m.user_id = (select auth.uid())
                 and (m.is_admin
                      or (m.is_manager and g.money_view in ('managers','team'))
                      or (m.is_team and g.money_view = 'team')))
$$;

create or replace function public.can_see_campaign(cid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.campaigns c where c.id = cid
                 and (public.is_staff(c.org_id) or public.in_ministry(c.ministry_id)
                      or c.requested_by = public.my_member_id(c.org_id)))
$$;

create or replace function public.can_see_design(did uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.designs d where d.id = did and public.can_see_campaign(d.campaign_id))
$$;

-- Start a new account: the signed-in person becomes its first admin.
create or replace function public.create_org(org_name text, org_mode text default 'church') returns uuid
language plpgsql security definer set search_path = '' as $$
declare oid uuid; em text;
begin
  if (select auth.uid()) is null then raise exception 'Sign in first'; end if;
  em := coalesce((select auth.jwt()) ->> 'email', '');
  insert into public.orgs (name, mode) values (org_name, coalesce(org_mode, 'church')) returning id into oid;
  insert into public.org_billing (org_id) values (oid);
  insert into public.members (org_id, user_id, name, email, is_admin, is_manager, is_team)
    values (oid, (select auth.uid()), coalesce((select auth.jwt()) -> 'user_metadata' ->> 'full_name', ''), em, true, true, true);
  return oid;
end $$;

-- Ask to join a ministry (an admin confirms).
create or replace function public.request_ministry(mid uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare o uuid; me uuid;
begin
  select org_id into o from public.ministries where id = mid;
  me := public.my_member_id(o);
  if me is null then raise exception 'Not in this account'; end if;
  insert into public.ministry_members (ministry_id, member_id, org_id, status)
    values (mid, me, o, 'pending') on conflict do nothing;
end $$;

-- Change your own name and email preference without touching roles.
create or replace function public.update_me(o uuid, new_name text, new_pref text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.members set name = coalesce(new_name, name), email_pref = coalesce(new_pref, email_pref)
   where org_id = o and user_id = (select auth.uid());
end $$;

-- When someone invited by email signs in for the first time, link them to their member rows.
create or replace function public.link_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.members set user_id = new.id where lower(email) = lower(new.email) and user_id is null;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.link_new_user();

-- Turn on row-level security everywhere.
alter table public.orgs enable row level security;
alter table public.org_billing enable row level security;
alter table public.members enable row level security;
alter table public.ministries enable row level security;
alter table public.ministry_budgets enable row level security;
alter table public.ministry_members enable row level security;
alter table public.formats enable row level security;
alter table public.format_deadlines enable row level security;
alter table public.campaigns enable row level security;
alter table public.designs enable row level security;
alter table public.tasks enable row level security;
alter table public.task_items enable row level security;
alter table public.posts enable row level security;
alter table public.post_dismissals enable row level security;
alter table public.time_entries enable row level security;
alter table public.timers enable row level security;
alter table public.away enable row level security;
alter table public.credit_adjustments enable row level security;

-- orgs
create policy "members read their account" on public.orgs for select to authenticated using ((select public.is_member(id)));
create policy "admins change setup" on public.orgs for update to authenticated using ((select public.is_admin(id))) with check ((select public.is_admin(id)));

-- org_billing: admins read; only the server writes
create policy "admins read billing" on public.org_billing for select to authenticated using ((select public.is_admin(org_id)));

-- members
create policy "members see the account's people" on public.members for select to authenticated using ((select public.is_member(org_id)));
create policy "admins add people" on public.members for insert to authenticated with check ((select public.is_admin(org_id)));
create policy "admins change people" on public.members for update to authenticated using ((select public.is_admin(org_id))) with check ((select public.is_admin(org_id)));
create policy "admins remove people" on public.members for delete to authenticated using ((select public.is_admin(org_id)));

-- ministries
-- Names only (budgets are separate), so users can pick a ministry to join.
create policy "members read ministry names" on public.ministries for select to authenticated using ((select public.is_member(org_id)));
create policy "admins add ministries" on public.ministries for insert to authenticated with check ((select public.is_admin(org_id)));
create policy "admins change ministries" on public.ministries for update to authenticated using ((select public.is_admin(org_id))) with check ((select public.is_admin(org_id)));
create policy "admins remove ministries" on public.ministries for delete to authenticated using ((select public.is_admin(org_id)));

-- ministry_budgets
create policy "money viewers and own ministry read budgets" on public.ministry_budgets for select to authenticated
  using ((select public.sees_money(org_id))
         or ((select public.in_ministry(ministry_id)) and exists (select 1 from public.orgs g where g.id = org_id and g.charge)));
create policy "admins set budgets" on public.ministry_budgets for insert to authenticated with check ((select public.is_admin(org_id)));
create policy "admins change budgets" on public.ministry_budgets for update to authenticated using ((select public.is_admin(org_id))) with check ((select public.is_admin(org_id)));
create policy "admins remove budgets" on public.ministry_budgets for delete to authenticated using ((select public.is_admin(org_id)));

-- ministry_members
create policy "team sees all; users see their own" on public.ministry_members for select to authenticated
  using ((select public.is_staff(org_id)) or member_id = (select public.my_member_id(org_id)));
create policy "admins add to ministries" on public.ministry_members for insert to authenticated with check ((select public.is_admin(org_id)));
create policy "admins confirm" on public.ministry_members for update to authenticated using ((select public.is_admin(org_id))) with check ((select public.is_admin(org_id)));
create policy "admins remove from ministries" on public.ministry_members for delete to authenticated using ((select public.is_admin(org_id)));

-- formats and their deadlines
create policy "members read formats" on public.formats for select to authenticated using ((select public.is_member(org_id)));
create policy "admins add formats" on public.formats for insert to authenticated with check ((select public.is_admin(org_id)));
create policy "admins change formats" on public.formats for update to authenticated using ((select public.is_admin(org_id))) with check ((select public.is_admin(org_id)));
create policy "admins remove formats" on public.formats for delete to authenticated using ((select public.is_admin(org_id)));
create policy "members read deadlines" on public.format_deadlines for select to authenticated using ((select public.is_member(org_id)));
create policy "admins add deadlines" on public.format_deadlines for insert to authenticated with check ((select public.is_admin(org_id)));
create policy "admins change deadlines" on public.format_deadlines for update to authenticated using ((select public.is_admin(org_id))) with check ((select public.is_admin(org_id)));
create policy "admins remove deadlines" on public.format_deadlines for delete to authenticated using ((select public.is_admin(org_id)));

-- campaigns
create policy "team sees all; users see their ministries" on public.campaigns for select to authenticated
  using ((select public.is_staff(org_id)) or (select public.in_ministry(ministry_id)) or requested_by = (select public.my_member_id(org_id)));
create policy "ministry users and team request" on public.campaigns for insert to authenticated
  with check (((select public.is_staff(org_id)) or (select public.in_ministry(ministry_id))) and requested_by = (select public.my_member_id(org_id)));
create policy "team updates campaigns" on public.campaigns for update to authenticated using ((select public.is_staff(org_id))) with check ((select public.is_staff(org_id)));
create policy "admins remove campaigns" on public.campaigns for delete to authenticated using ((select public.is_admin(org_id)));

-- designs
create policy "see designs of visible campaigns" on public.designs for select to authenticated using ((select public.can_see_campaign(campaign_id)));
create policy "requester or team adds designs" on public.designs for insert to authenticated
  with check ((select public.is_staff(org_id))
              or exists (select 1 from public.campaigns c where c.id = campaign_id and c.requested_by = (select public.my_member_id(c.org_id))));
create policy "team updates designs" on public.designs for update to authenticated using ((select public.is_staff(org_id))) with check ((select public.is_staff(org_id)));
create policy "admins remove designs" on public.designs for delete to authenticated using ((select public.is_admin(org_id)));

-- tasks and checklist items
create policy "see tasks of visible designs" on public.tasks for select to authenticated using ((select public.can_see_design(design_id)));
create policy "requester or team adds tasks" on public.tasks for insert to authenticated
  with check ((select public.is_staff(org_id))
              or exists (select 1 from public.designs d join public.campaigns c on c.id = d.campaign_id
                         where d.id = design_id and c.requested_by = (select public.my_member_id(c.org_id))));
create policy "team updates tasks" on public.tasks for update to authenticated using ((select public.is_staff(org_id))) with check ((select public.is_staff(org_id)));
create policy "team removes tasks" on public.tasks for delete to authenticated using ((select public.is_staff(org_id)));
create policy "see items of visible tasks" on public.task_items for select to authenticated
  using (exists (select 1 from public.tasks t where t.id = task_id and (select public.can_see_design(t.design_id))));
create policy "requester or team adds items" on public.task_items for insert to authenticated
  with check ((select public.is_staff(org_id))
              or exists (select 1 from public.tasks t join public.designs d on d.id = t.design_id join public.campaigns c on c.id = d.campaign_id
                         where t.id = task_id and c.requested_by = (select public.my_member_id(c.org_id))));
create policy "team updates items" on public.task_items for update to authenticated using ((select public.is_staff(org_id))) with check ((select public.is_staff(org_id)));
create policy "team removes items" on public.task_items for delete to authenticated using ((select public.is_staff(org_id)));

-- discussion
create policy "see posts of visible campaigns" on public.posts for select to authenticated using ((select public.can_see_campaign(campaign_id)));
create policy "post as yourself" on public.posts for insert to authenticated
  with check ((select public.can_see_campaign(campaign_id)) and author_member_id = (select public.my_member_id(org_id)));
create policy "edit your own posts" on public.posts for update to authenticated
  using (author_member_id = (select public.my_member_id(org_id))) with check (author_member_id = (select public.my_member_id(org_id)));
create policy "remove your own posts, or admins" on public.posts for delete to authenticated
  using (author_member_id = (select public.my_member_id(org_id)) or (select public.is_admin(org_id)));
create policy "your own dismissals" on public.post_dismissals for all to authenticated
  using (member_id = (select public.my_member_id(org_id))) with check (member_id = (select public.my_member_id(org_id)));

-- time tracking (media team only)
create policy "team reads time" on public.time_entries for select to authenticated using ((select public.is_staff(org_id)));
create policy "log your own time" on public.time_entries for insert to authenticated
  with check ((select public.is_staff(org_id)) and (member_id = (select public.my_member_id(org_id)) or (select public.is_admin(org_id))));
create policy "change your own time" on public.time_entries for update to authenticated
  using (member_id = (select public.my_member_id(org_id)) or (select public.is_admin(org_id)))
  with check (member_id = (select public.my_member_id(org_id)) or (select public.is_admin(org_id)));
create policy "remove your own time" on public.time_entries for delete to authenticated
  using (member_id = (select public.my_member_id(org_id)) or (select public.is_admin(org_id)));
create policy "team sees timers" on public.timers for select to authenticated using ((select public.is_staff(org_id)));
create policy "run your own timer" on public.timers for insert to authenticated
  with check ((select public.is_staff(org_id)) and member_id = (select public.my_member_id(org_id)));
create policy "stop your own timer" on public.timers for delete to authenticated using (member_id = (select public.my_member_id(org_id)));

-- out of office
create policy "team sees time off" on public.away for select to authenticated using ((select public.is_staff(org_id)));
create policy "add your own time off, or managers" on public.away for insert to authenticated
  with check ((select public.is_staff(org_id)) and (member_id = (select public.my_member_id(org_id)) or (select public.is_boss(org_id))));
create policy "change your own time off, or managers" on public.away for update to authenticated
  using (member_id = (select public.my_member_id(org_id)) or (select public.is_boss(org_id)))
  with check (member_id = (select public.my_member_id(org_id)) or (select public.is_boss(org_id)));
create policy "remove your own time off, or managers" on public.away for delete to authenticated
  using (member_id = (select public.my_member_id(org_id)) or (select public.is_boss(org_id)));

-- credit history
create policy "money viewers and own ministry read credit history" on public.credit_adjustments for select to authenticated
  using ((select public.sees_money(org_id))
         or ((select public.in_ministry(ministry_id)) and exists (select 1 from public.orgs g where g.id = org_id and g.charge)));
create policy "admins and managers adjust credits" on public.credit_adjustments for insert to authenticated
  with check ((select public.is_boss(org_id)) and (select public.sees_money(org_id)));

-- Only signed-in people may call the helpers and actions.
revoke execute on function public.create_org(text, text), public.request_ministry(uuid), public.update_me(uuid, text, text) from public, anon;
grant execute on function public.create_org(text, text), public.request_ministry(uuid), public.update_me(uuid, text, text) to authenticated;
revoke execute on function public.link_new_user() from public, anon, authenticated;
