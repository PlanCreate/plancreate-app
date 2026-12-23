-- Headings that group formats ("Graphic design", "Video"), in the order admins arrange them.
create table public.format_sections (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.orgs(id) on delete cascade,
  name text not null,
  sort int not null default 0,
  created_at timestamptz not null default now()
);
create index on public.format_sections (org_id);
alter table public.formats add column if not exists section_id uuid references public.format_sections(id) on delete set null;
create index on public.formats (section_id);
alter table public.format_sections enable row level security;
create policy "members read sections" on public.format_sections for select to authenticated using ((select private.is_member(org_id)));
create policy "admins add sections" on public.format_sections for insert to authenticated with check ((select private.is_admin(org_id)));
create policy "admins change sections" on public.format_sections for update to authenticated using ((select private.is_admin(org_id))) with check ((select private.is_admin(org_id)));
create policy "admins remove sections" on public.format_sections for delete to authenticated using ((select private.is_admin(org_id)));
