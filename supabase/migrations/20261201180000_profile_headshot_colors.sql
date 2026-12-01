-- LO branding: headshot photo and two brand colors (hex). Headshots share the public "logos" bucket,
-- stored in each LO's own folder, so the existing owner-only storage policies apply.
alter table public.profiles
  add column if not exists headshot_path text check (char_length(headshot_path) <= 300),
  add column if not exists brand_color text check (brand_color ~ '^#[0-9a-fA-F]{6}$'),
  add column if not exists brand_accent text check (brand_accent ~ '^#[0-9a-fA-F]{6}$');

-- Borrower view: same as before, plus headshot and colors in the branding block.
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
      'website', coalesce(prof.website, ''), 'tagline', coalesce(prof.tagline, ''), 'logo_path', prof.logo_path,
      'headshot_path', prof.headshot_path, 'brand_color', prof.brand_color, 'brand_accent', prof.brand_accent));
end $$;
revoke all on function public.get_shared_comparison(text) from public;
grant execute on function public.get_shared_comparison(text) to anon, authenticated;
