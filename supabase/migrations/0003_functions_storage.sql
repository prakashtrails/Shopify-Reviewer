-- Atomic shop + owner-membership creation for a freshly signed-up user.
-- SECURITY DEFINER so it can write both rows without loosening RLS (a user must
-- not be able to insert an arbitrary membership into someone else's shop).
create or replace function create_shop_for_current_user(p_domain text, p_email text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_shop_id uuid;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;

  insert into shops (shop_domain, email)
  values (p_domain, p_email)
  returning id into v_shop_id;

  insert into shop_members (shop_id, user_id, role)
  values (v_shop_id, auth.uid(), 'owner');

  insert into discount_settings (shop_id) values (v_shop_id)
  on conflict (shop_id) do nothing;

  return v_shop_id;
end;
$$;

grant execute on function create_shop_for_current_user(text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Storage bucket for review photos/videos. Public read (so the widget can show
-- images directly); writes happen only via service-role signed upload URLs.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'review-media', 'review-media', true, 52428800,
  array['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/quicktime','video/webm']
)
on conflict (id) do nothing;

-- Allow public read of objects in this bucket (belt-and-braces; bucket is public).
create policy "review-media public read"
  on storage.objects for select
  using (bucket_id = 'review-media');
