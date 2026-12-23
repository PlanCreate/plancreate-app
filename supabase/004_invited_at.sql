-- When this person's invitation email was last sent (null = not invited yet).
alter table public.members add column if not exists invited_at timestamptz;
