-- PlanCreate core schema: one row in orgs per church or studio; every other table carries org_id.

create table public.orgs (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  mode text not null default 'church' check (mode in ('church','business')),
  logo_path text,
  head_color text,
  line_color text,
  charge boolean not null default false,          -- ministries/clients spend credits
  unit text not null default 'credits',
  period text not null default 'quarter' check (period in ('month','quarter','year')),
  money_view text not null default 'admins' check (money_view in ('admins','managers','team')),
  features jsonb not null default '{"time":true,"retainer":false,"nudge":true,"away":true}'::jsonb,
  jobs text[] not null default '{}',
  setup_done boolean not null default false,
  created_at timestamptz not null default now()
);

-- Subscription state is written only by the server (Stripe webhooks), never by the app.
create table public.org_billing (
  org_id uuid primary key references public.orgs(id) on delete cascade,
  plan text not null default 'basic' check (plan in ('basic','standard','premium')),
  status text not null default 'trialing',
  trial_ends_at timestamptz default (now() + interval '30 days'),
  stripe_customer_id text,
  stripe_subscription_id text,
  discount_code text
);

-- Everyone in an account: admins, media team, and ministry/client users.
create table public.members (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.orgs(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,   -- filled when they first sign in
  name text not null default '',
  email text not null,
  is_admin boolean not null default false,
  is_manager boolean not null default false,
  is_team boolean not null default false,          -- on the media team
  jobs text[] not null default '{}',
  weekly_hours numeric not null default 0 check (weekly_hours >= 0),
  email_pref text not null default 'each' check (email_pref in ('each','daily','none')),
  created_at timestamptz not null default now(),
  unique (org_id, email)
);
create index on public.members (user_id);

create table public.ministries (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.orgs(id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now()
);
create index on public.ministries (org_id);

-- Budgets and fees live apart so designers never read them.
create table public.ministry_budgets (
  ministry_id uuid primary key references public.ministries(id) on delete cascade,
  org_id uuid not null references public.orgs(id) on delete cascade,
  budget numeric not null default 0 check (budget >= 0),   -- credits per period
  year_start_month int not null default 1 check (year_start_month between 1 and 12),
  retainer_fee numeric not null default 0 check (retainer_fee >= 0)
);
create index on public.ministry_budgets (org_id);

create table public.ministry_members (
  ministry_id uuid not null references public.ministries(id) on delete cascade,
  member_id uuid not null references public.members(id) on delete cascade,
  org_id uuid not null references public.orgs(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','confirmed')),
  primary key (ministry_id, member_id)
);
create index on public.ministry_members (member_id);
create index on public.ministry_members (org_id);

create table public.formats (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.orgs(id) on delete cascade,
  name text not null,
  cost numeric not null default 0 check (cost >= 0),          -- credits = team hours
  request_days int not null check (request_days >= 0),        -- request deadline, days before first air date
  ask text not null default '',                               -- question on the request form
  job text,
  lead_member_id uuid references public.members(id) on delete set null,
  backup_member_id uuid references public.members(id) on delete set null,
  per_day_cap int check (per_day_cap > 0),
  per_week_cap int check (per_week_cap > 0),
  same_week_hours numeric check (same_week_hours >= 0),       -- team hours for each extra request in the same week
  sort int not null default 0,
  created_at timestamptz not null default now()
);
create index on public.formats (org_id);
create index on public.formats (lead_member_id);
create index on public.formats (backup_member_id);

create table public.format_deadlines (
  id uuid primary key default gen_random_uuid(),
  format_id uuid not null references public.formats(id) on delete cascade,
  org_id uuid not null references public.orgs(id) on delete cascade,
  name text not null,
  days_before int not null check (days_before >= 0),
  items text[] not null default '{}',                         -- checklist template
  sort int not null default 0
);
create index on public.format_deadlines (format_id);
create index on public.format_deadlines (org_id);

create table public.campaigns (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.orgs(id) on delete cascade,
  ministry_id uuid not null references public.ministries(id) on delete restrict,
  title text not null,
  event_date date not null,
  where_text text not null default '',
  audience text not null default '',
  contact text not null default '',
  message text not null default '',
  requested_on date not null default current_date,
  requested_by uuid references public.members(id) on delete set null,
  lead_member_id uuid references public.members(id) on delete set null,
  temp_lead_member_id uuid references public.members(id) on delete set null,
  extra text check (extra in ('pending','approved','denied')),  -- held for approval
  rush boolean not null default false,
  credits_needed numeric not null default 0,
  credits_granted numeric not null default 0,
  created_at timestamptz not null default now()
);
create index on public.campaigns (org_id, event_date);
create index on public.campaigns (ministry_id);
create index on public.campaigns (requested_by);
create index on public.campaigns (lead_member_id);
create index on public.campaigns (temp_lead_member_id);

create table public.designs (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.orgs(id) on delete cascade,
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  format_id uuid references public.formats(id) on delete set null,
  name text not null,
  cost numeric not null default 0,
  status text not null default 'requested' check (status in ('requested','working','review','done','declined')),
  designer_member_id uuid references public.members(id) on delete set null,
  air_dates date[] not null default '{}',
  answer text not null default '',
  created_at timestamptz not null default now()
);
create index on public.designs (campaign_id);
create index on public.designs (org_id);
create index on public.designs (format_id);
create index on public.designs (designer_member_id);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.orgs(id) on delete cascade,
  design_id uuid not null references public.designs(id) on delete cascade,
  name text not null,
  due date,
  done boolean not null default false,
  assignee_member_id uuid references public.members(id) on delete set null,
  sort int not null default 0
);
create index on public.tasks (design_id);
create index on public.tasks (org_id, due);
create index on public.tasks (assignee_member_id);

create table public.task_items (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.orgs(id) on delete cascade,
  task_id uuid not null references public.tasks(id) on delete cascade,
  name text not null,
  due date,
  done boolean not null default false,
  sort int not null default 0
);
create index on public.task_items (task_id);
create index on public.task_items (org_id);

create table public.posts (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.orgs(id) on delete cascade,
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  design_id uuid references public.designs(id) on delete cascade,
  author_member_id uuid references public.members(id) on delete set null,
  body text not null,
  created_at timestamptz not null default now()
);
create index on public.posts (campaign_id, created_at);
create index on public.posts (design_id);
create index on public.posts (org_id);
create index on public.posts (author_member_id);

-- "No reply needed" or replied: stops the 8-business-hour reminder for that person.
create table public.post_dismissals (
  post_id uuid not null references public.posts(id) on delete cascade,
  member_id uuid not null references public.members(id) on delete cascade,
  org_id uuid not null references public.orgs(id) on delete cascade,
  primary key (post_id, member_id)
);
create index on public.post_dismissals (member_id);
create index on public.post_dismissals (org_id);

create table public.time_entries (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.orgs(id) on delete cascade,
  design_id uuid not null references public.designs(id) on delete cascade,
  member_id uuid not null references public.members(id) on delete cascade,
  worked_on date not null default current_date,
  hours numeric not null check (hours > 0),
  note text not null default '',
  created_at timestamptz not null default now()
);
create index on public.time_entries (design_id);
create index on public.time_entries (member_id);
create index on public.time_entries (org_id);

create table public.timers (
  member_id uuid primary key references public.members(id) on delete cascade,
  org_id uuid not null references public.orgs(id) on delete cascade,
  design_id uuid not null references public.designs(id) on delete cascade,
  started_at timestamptz not null default now()
);
create index on public.timers (org_id);
create index on public.timers (design_id);

create table public.away (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.orgs(id) on delete cascade,
  member_id uuid not null references public.members(id) on delete cascade,
  starts date not null,
  ends date not null,
  note text not null default '',
  check (ends >= starts)
);
create index on public.away (org_id, ends);
create index on public.away (member_id);

create table public.credit_adjustments (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.orgs(id) on delete cascade,
  ministry_id uuid not null references public.ministries(id) on delete cascade,
  on_date date not null default current_date,
  amount numeric not null,
  note text not null default '',
  created_by uuid references public.members(id) on delete set null,
  created_at timestamptz not null default now()
);
create index on public.credit_adjustments (ministry_id);
create index on public.credit_adjustments (org_id);
create index on public.credit_adjustments (created_by);
