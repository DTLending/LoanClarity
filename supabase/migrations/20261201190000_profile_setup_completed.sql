-- First-login setup: new loan officers are sent to the setup page until they finish it once.
alter table public.profiles add column if not exists setup_completed_at timestamptz;
