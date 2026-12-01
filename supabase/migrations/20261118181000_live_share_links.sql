-- Live share links (Mortgage Coach style): one permanent link per comparison that always shows
-- the latest saved version and the LO's current branding.

-- Links now point at the live comparison instead of holding a copy.
alter table public.share_links alter column snapshot drop not null;
alter table public.share_links alter column comparison_id set not null;
alter table public.share_links alter column expires_at drop not null;
alter table public.share_links alter column expires_at set default null;   -- null = never expires

-- Deleting a comparison deletes its link.
alter table public.share_links drop constraint share_links_comparison_id_fkey;
alter table public.share_links add constraint share_links_comparison_id_fkey
  foreign key (comparison_id) references public.comparisons (id) on delete cascade;

-- At most one active link per comparison.
create unique index share_links_one_active_per_comparison on public.share_links (comparison_id) where revoked_at is null;

-- A link may only point at the LO's own comparison.
drop policy "own share links: insert" on public.share_links;
create policy "own share links: insert" on public.share_links for insert to authenticated
  with check (owner_id = (select auth.uid())
    and exists (select 1 from public.comparisons c where c.id = comparison_id and c.owner_id = (select auth.uid())));

-- Borrower view: latest comparison + current LO branding. Counts a view.
create or replace function public.get_shared_comparison(share_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare link public.share_links; comp public.comparisons; prof public.profiles;
begin
  if share_token is null or share_token !~ '^[0-9a-f]{48}$' then return null; end if;
  update public.share_links
     set view_count = view_count + 1, last_viewed_at = now()
   where token = share_token and revoked_at is null and (expires_at is null or expires_at > now())
  returning * into link;
  if not found then return null; end if;
  select * into comp from public.comparisons where id = link.comparison_id;
  if not found then return null; end if;
  select * into prof from public.profiles where id = link.owner_id;
  return jsonb_build_object(
    'comparison', comp.data,
    'updated_at', comp.updated_at,
    'version', greatest(comp.updated_at, prof.updated_at),
    'branding', jsonb_build_object(
      'full_name', coalesce(prof.full_name, ''), 'nmls_id', coalesce(prof.nmls_id, ''), 'title', coalesce(prof.title, ''),
      'company_name', coalesce(prof.company_name, ''), 'company_nmls', coalesce(prof.company_nmls, ''),
      'phone', coalesce(prof.phone, ''), 'contact_email', coalesce(prof.contact_email, ''),
      'website', coalesce(prof.website, ''), 'tagline', coalesce(prof.tagline, ''), 'logo_path', prof.logo_path));
end $$;

-- Lightweight check the borrower page polls to see if anything changed (does not count a view).
create or replace function public.get_shared_version(share_token text) returns timestamptz
language sql stable security definer set search_path = '' as $$
  select greatest(c.updated_at, p.updated_at)
    from public.share_links l
    join public.comparisons c on c.id = l.comparison_id
    left join public.profiles p on p.id = l.owner_id
   where share_token ~ '^[0-9a-f]{48}$' and l.token = share_token
     and l.revoked_at is null and (l.expires_at is null or l.expires_at > now());
$$;

revoke all on function public.get_shared_version(text) from public;
grant execute on function public.get_shared_version(text) to anon, authenticated;
