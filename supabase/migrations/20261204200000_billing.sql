-- Billing: Stripe subscriptions (written only by Edge Functions / service role) + comped accounts.
alter table public.subscriptions add column if not exists trial_end timestamptz;

-- Status of the signed-in user's billing, for the app and the Account page.
-- Access: comped, trialing, active, or past_due (Stripe is retrying the card).
create or replace function public.billing_status() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'status', coalesce(s.status, 'none'),
    'access', coalesce(s.status, 'none') in ('comped', 'trialing', 'active', 'past_due'),
    'plan', s.plan,
    'trial_end', s.trial_end,
    'current_period_end', s.current_period_end,
    'cancel_at_period_end', coalesce(s.cancel_at_period_end, false),
    'has_customer', s.stripe_customer_id is not null,
    'had_subscription', s.stripe_subscription_id is not null,
    'founding_left', greatest(0, 100 - (select count(*) from public.subscriptions f
                                       where f.plan = 'founding' and f.status in ('trialing', 'active', 'past_due')))
  )
  from (select 1) one
  left join public.subscriptions s on s.owner_id = auth.uid();
$$;
revoke all on function public.billing_status() from public, anon;
grant execute on function public.billing_status() to authenticated, service_role;

-- Comped (free) accounts: Nick, Mitch and Marcus.
insert into public.subscriptions (owner_id, status, plan)
select id, 'comped', 'comped' from auth.users
 where email in ('nick@distinctionteam.com', 'mitch@distinctionteam.com', 'marcus@whosgotyourmortgage.com')
on conflict (owner_id) do update set status = 'comped', plan = 'comped';
