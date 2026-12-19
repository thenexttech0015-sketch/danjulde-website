-- Add Agent leasing proposals to an existing Danjulde Supabase project.
-- Re-run safely to restore policies, triggers, and RPC definitions.

alter table public.listings
  add column if not exists owner_id uuid references auth.users(id) on delete set null,
  add column if not exists video_url text,
  add column if not exists is_featured boolean not null default false,
  add column if not exists availability_status text not null default 'available'
    check (availability_status in ('available', 'sold', 'rented')),
  add column if not exists review_snapshot jsonb,
  add column if not exists review_note text,
  add column if not exists reviewed_at timestamptz,
  add column if not exists reviewed_by_email text,
  add column if not exists agent_email text;

create table if not exists public.agent_accounts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text,
  role text not null default 'agent',
  is_active boolean not null default true,
  updated_at timestamptz not null default now()
);
alter table public.agent_accounts add column if not exists email text;
alter table public.agent_accounts add column if not exists role text not null default 'agent';
alter table public.agent_accounts add column if not exists is_active boolean not null default true;
alter table public.agent_accounts add column if not exists updated_at timestamptz not null default now();
update public.agent_accounts as agent
set email = account.email,
    role = coalesce(account.raw_app_meta_data ->> 'role', 'agent')
from auth.users as account
where agent.user_id = account.id
  and (agent.email is distinct from account.email
    or agent.role is distinct from coalesce(account.raw_app_meta_data ->> 'role', 'agent'));
update public.listings as listing
set agent_email = account.email
from auth.users as account
where listing.owner_id = account.id and listing.agent_email is null;
alter table public.agent_accounts enable row level security;
revoke all on public.agent_accounts from public, anon, authenticated;
grant select on public.agent_accounts to authenticated;
drop policy if exists "admins can view agent accounts" on public.agent_accounts;
create policy "admins can view agent accounts" on public.agent_accounts
  for select to authenticated
  using ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
drop policy if exists "agents can view their account status" on public.agent_accounts;
create policy "agents can view their account status" on public.agent_accounts
  for select to authenticated
  using (
    user_id = (select auth.uid())
    and (select auth.jwt() -> 'app_metadata' ->> 'role') = 'agent'
  );
insert into public.agent_accounts (user_id, email, role, is_active)
select id, email, 'agent', true from auth.users where raw_app_meta_data ->> 'role' = 'agent'
on conflict (user_id) do nothing;

drop policy if exists "staff can read all listings" on public.listings;
create policy "staff can read all listings"
  on public.listings for select to authenticated
  using ((select auth.jwt() -> 'app_metadata' ->> 'role') in ('admin', 'secretary'));

drop policy if exists "agents can read their own listings" on public.listings;
create policy "agents can read their own listings"
  on public.listings for select to authenticated
  using (
    owner_id = (select auth.uid())
    and (select auth.jwt() -> 'app_metadata' ->> 'role') = 'agent'
    and exists (select 1 from public.agent_accounts where user_id = (select auth.uid()) and is_active)
  );

drop policy if exists "agents can update availability of own listings" on public.listings;
create policy "agents can update availability of own listings"
  on public.listings for update to authenticated
  using (
    owner_id = (select auth.uid())
    and (select auth.jwt() -> 'app_metadata' ->> 'role') = 'agent'
    and status = 'published'
    and exists (select 1 from public.agent_accounts where user_id = (select auth.uid()) and is_active)
  )
  with check (
    owner_id = (select auth.uid())
    and (select auth.jwt() -> 'app_metadata' ->> 'role') = 'agent'
    and status = 'published'
    and exists (select 1 from public.agent_accounts where user_id = (select auth.uid()) and is_active)
  );

drop policy if exists "agents can submit edits to own listings for review" on public.listings;
create policy "agents can submit edits to own listings for review" on public.listings
  for update to authenticated
  using (
    owner_id = (select auth.uid())
    and (select auth.jwt() -> 'app_metadata' ->> 'role') = 'agent'
    and status = 'published'
    and exists (select 1 from public.agent_accounts where user_id = (select auth.uid()) and is_active)
  )
  with check (
    owner_id = (select auth.uid())
    and (select auth.jwt() -> 'app_metadata' ->> 'role') = 'agent'
    and status in ('published', 'pending_review')
    and exists (select 1 from public.agent_accounts where user_id = (select auth.uid()) and is_active)
  );

revoke all on public.listings from anon, authenticated;
grant select on public.listings to anon, authenticated;
grant insert, delete on public.listings to authenticated;
grant update (title, category, description, location, price, image_url, video_url, status, is_featured, availability_status)
  on public.listings to authenticated;

drop policy if exists "admins can manage listings" on public.listings;
create policy "admins can manage listings"
  on public.listings for all to authenticated
  using ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

alter table public.customer_requests
  add column if not exists listing_id bigint references public.listings(id) on delete set null;
alter table public.customer_requests enable row level security;
grant select, insert, update on public.customer_requests to authenticated;
grant usage, select on sequence public.customer_requests_id_seq to authenticated;
revoke update on public.customer_requests from authenticated;
grant update (status) on public.customer_requests to authenticated;
drop policy if exists "agents can view inquiries on own listings" on public.customer_requests;
create policy "agents can view inquiries on own listings" on public.customer_requests
  for select to authenticated
  using (
    (select auth.jwt() -> 'app_metadata' ->> 'role') = 'agent'
    and exists (
      select 1 from public.agent_accounts
      where user_id = (select auth.uid()) and is_active
    )
    and exists (
      select 1 from public.listings
      where listings.id = customer_requests.listing_id
        and listings.owner_id = (select auth.uid())
    )
  );
drop policy if exists "staff can update customer request status" on public.customer_requests;
create policy "staff can update customer request status" on public.customer_requests
  for update to authenticated
  using ((select auth.jwt() -> 'app_metadata' ->> 'role') in ('admin', 'secretary'))
  with check ((select auth.jwt() -> 'app_metadata' ->> 'role') in ('admin', 'secretary'));
drop policy if exists "agents can update inquiry status on own listings" on public.customer_requests;

create table if not exists public.agent_inquiry_comments (
  id uuid primary key default gen_random_uuid(),
  request_id bigint not null references public.customer_requests(id) on delete cascade,
  agent_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  comment text not null check (length(btrim(comment)) between 1 and 2000),
  created_at timestamptz not null default now()
);
alter table public.agent_inquiry_comments enable row level security;
revoke all on public.agent_inquiry_comments from public, anon, authenticated;
grant select on public.agent_inquiry_comments to authenticated;
grant insert (request_id, comment) on public.agent_inquiry_comments to authenticated;
drop policy if exists "staff can view agent inquiry comments" on public.agent_inquiry_comments;
create policy "staff can view agent inquiry comments" on public.agent_inquiry_comments
  for select to authenticated
  using ((select auth.jwt() -> 'app_metadata' ->> 'role') in ('admin', 'secretary'));
drop policy if exists "agents can view comments on own listing inquiries" on public.agent_inquiry_comments;
create policy "agents can view comments on own listing inquiries" on public.agent_inquiry_comments
  for select to authenticated
  using (
    (select auth.jwt() -> 'app_metadata' ->> 'role') = 'agent'
    and agent_id = (select auth.uid())
    and exists (
      select 1 from public.agent_accounts
      where user_id = (select auth.uid()) and is_active
    )
    and exists (
      select 1
      from public.customer_requests as request
      join public.listings on listings.id = request.listing_id
      where request.id = agent_inquiry_comments.request_id
        and listings.owner_id = (select auth.uid())
    )
  );
drop policy if exists "agents can comment on own listing inquiries" on public.agent_inquiry_comments;
create policy "agents can comment on own listing inquiries" on public.agent_inquiry_comments
  for insert to authenticated
  with check (
    (select auth.jwt() -> 'app_metadata' ->> 'role') = 'agent'
    and agent_id = (select auth.uid())
    and exists (
      select 1 from public.agent_accounts
      where user_id = (select auth.uid()) and is_active
    )
    and exists (
      select 1
      from public.customer_requests as request
      join public.listings on listings.id = request.listing_id
      where request.id = agent_inquiry_comments.request_id
        and listings.owner_id = (select auth.uid())
    )
  );

create table if not exists public.blog_posts (
  id bigint generated by default as identity primary key,
  author_id uuid not null references auth.users(id),
  title text not null check (length(btrim(title)) between 1 and 180),
  body text not null check (length(btrim(body)) between 1 and 20000),
  status text not null default 'draft' check (status in ('draft', 'published')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.blog_posts enable row level security;
revoke all on public.blog_posts from public, anon, authenticated;
grant select on public.blog_posts to anon, authenticated;
grant insert, update, delete on public.blog_posts to authenticated;
grant usage, select on sequence public.blog_posts_id_seq to authenticated;
drop policy if exists "public can read published blog posts" on public.blog_posts;
create policy "public can read published blog posts" on public.blog_posts
  for select using (status = 'published');
drop policy if exists "admins can manage blog posts" on public.blog_posts;
create policy "admins can manage blog posts" on public.blog_posts
  for all to authenticated
  using ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

create table if not exists public.site_settings (
  setting_key text primary key,
  setting_value text not null,
  updated_at timestamptz not null default now()
);
alter table public.site_settings enable row level security;
revoke all on public.site_settings from public, anon, authenticated;
grant select on public.site_settings to anon, authenticated;
grant insert, update, delete on public.site_settings to authenticated;
drop policy if exists "public can read site settings" on public.site_settings;
create policy "public can read site settings" on public.site_settings
  for select using (true);
drop policy if exists "admins can manage site settings" on public.site_settings;
create policy "admins can manage site settings" on public.site_settings
  for all to authenticated
  using ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
insert into public.site_settings (setting_key, setting_value) values
  ('company_name', 'Danjulde Nig. Ltd'),
  ('contact_phone', ''),
  ('whatsapp_number', '2349162368390'),
  ('office_address', 'Jalingo, Taraba State, Nigeria')
on conflict (setting_key) do nothing;

insert into storage.buckets (id, name, public)
values ('listing-images', 'listing-images', true)
on conflict (id) do update set public = true;

update storage.buckets
set file_size_limit = 5242880,
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
where id = 'listing-images';

drop policy if exists "agents upload own listing images" on storage.objects;
create policy "agents upload own listing images"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'listing-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select auth.jwt() -> 'app_metadata' ->> 'role') = 'agent'
    and exists (select 1 from public.agent_accounts where user_id = (select auth.uid()) and is_active)
  );

drop policy if exists "agents update own listing images" on storage.objects;
create policy "agents update own listing images"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'listing-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select auth.jwt() -> 'app_metadata' ->> 'role') = 'agent'
    and exists (select 1 from public.agent_accounts where user_id = (select auth.uid()) and is_active)
  )
  with check (
    bucket_id = 'listing-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select auth.jwt() -> 'app_metadata' ->> 'role') = 'agent'
    and exists (select 1 from public.agent_accounts where user_id = (select auth.uid()) and is_active)
  );

drop policy if exists "admins manage listing images" on storage.objects;
create policy "admins manage listing images"
  on storage.objects for all to authenticated
  using (
    bucket_id = 'listing-images'
    and (select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  )
  with check (
    bucket_id = 'listing-images'
    and (select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  );

drop policy if exists "agents delete own listing images" on storage.objects;
create policy "agents delete own listing images"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'listing-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select auth.jwt() -> 'app_metadata' ->> 'role') = 'agent'
    and exists (select 1 from public.agent_accounts where user_id = (select auth.uid()) and is_active)
  );

create or replace function public.guard_agent_listing_update()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.jwt() -> 'app_metadata' ->> 'role') = 'agent' then
    if old.owner_id is distinct from (select auth.uid()) or old.status <> 'published'
      or not exists (select 1 from public.agent_accounts where user_id = (select auth.uid()) and is_active) then
      raise exception 'Only published listings owned by this active Agent can be edited' using errcode = '42501';
    end if;
    new.owner_id := old.owner_id;
    new.match_title := old.match_title;
    new.is_featured := old.is_featured;
    new.review_note := old.review_note;
    new.reviewed_at := old.reviewed_at;
    new.reviewed_by_email := old.reviewed_by_email;
    new.agent_email := old.agent_email;
    if new.title is distinct from old.title
      or new.category is distinct from old.category
      or new.description is distinct from old.description
      or new.location is distinct from old.location
      or new.price is distinct from old.price
      or new.image_url is distinct from old.image_url
      or new.video_url is distinct from old.video_url then
      new.review_snapshot := jsonb_build_object(
        'title', old.title, 'category', old.category, 'description', old.description,
        'location', old.location, 'price', old.price, 'image_url', old.image_url,
        'video_url', old.video_url
      );
      new.status := 'pending_review';
      new.reviewed_at := null;
      new.reviewed_by_email := null;
      new.review_note := null;
    else
      new.status := old.status;
      new.review_snapshot := old.review_snapshot;
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists guard_agent_listing_update on public.listings;
create trigger guard_agent_listing_update before update on public.listings
  for each row execute function public.guard_agent_listing_update();
revoke all on function public.guard_agent_listing_update() from public, anon;

create or replace function public.review_agent_listing(p_listing_id bigint, p_decision text, p_review_note text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare listing public.listings%rowtype; reviewer_email text;
begin
  if (select auth.jwt() -> 'app_metadata' ->> 'role') is distinct from 'admin' then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  if p_decision not in ('approve', 'reject') then
    raise exception 'Decision must be approve or reject' using errcode = '22023';
  end if;
  select email into reviewer_email from auth.users where id = (select auth.uid());
  if reviewer_email is null then raise exception 'Unable to identify reviewing administrator'; end if;
  select * into listing from public.listings where id = p_listing_id for update;
  if not found or listing.owner_id is null or listing.status <> 'pending_review' then
    raise exception 'Listing is not awaiting review' using errcode = '22023';
  end if;
  if p_decision = 'approve' then
    update public.listings set status = 'published', review_snapshot = null,
      review_note = nullif(btrim(coalesce(p_review_note, '')), ''),
      reviewed_at = now(), reviewed_by_email = reviewer_email where id = p_listing_id;
  elsif listing.review_snapshot is not null then
    update public.listings set title = listing.review_snapshot ->> 'title',
      category = listing.review_snapshot ->> 'category',
      description = listing.review_snapshot ->> 'description',
      location = listing.review_snapshot ->> 'location',
      price = listing.review_snapshot ->> 'price',
      image_url = listing.review_snapshot ->> 'image_url',
      video_url = listing.review_snapshot ->> 'video_url',
      status = 'published', review_snapshot = null,
      review_note = nullif(btrim(coalesce(p_review_note, '')), ''),
      reviewed_at = now(), reviewed_by_email = reviewer_email where id = p_listing_id;
  else
    update public.listings set status = 'rejected',
      review_note = nullif(btrim(coalesce(p_review_note, '')), ''),
      reviewed_at = now(), reviewed_by_email = reviewer_email where id = p_listing_id;
  end if;
end;
$$;
revoke all on function public.review_agent_listing(bigint, text, text) from public, anon;
grant execute on function public.review_agent_listing(bigint, text, text) to authenticated;

drop function if exists public.save_listing_by_title(text, text, text, text, text, text, text, text);
create or replace function public.save_listing_by_title(
  p_match_title text, p_title text, p_category text, p_description text,
  p_location text, p_price text, p_image_url text, p_security_rating text, p_video_url text
)
returns integer language plpgsql security definer set search_path = '' as $$
declare normalized_key text := lower(btrim(coalesce(p_match_title, ''))); affected_rows integer;
begin
  if (select auth.jwt() -> 'app_metadata' ->> 'role') is distinct from 'admin'
    and (select auth.jwt() -> 'app_metadata' ->> 'role') is distinct from 'secretary' then
    raise exception 'Administrator or secretary access required' using errcode = '42501';
  end if;
  if normalized_key = '' or btrim(coalesce(p_title, '')) = '' or btrim(coalesce(p_category, '')) = '' then
    raise exception 'Matching title, title, and category are required' using errcode = '22023';
  end if;
  update public.listings as listing
  set match_title = normalized_key, title = btrim(p_title), category = btrim(p_category),
    description = nullif(btrim(coalesce(p_description, '')), ''),
    location = nullif(btrim(coalesce(p_location, '')), ''),
    price = nullif(btrim(coalesce(p_price, '')), ''),
    image_url = nullif(btrim(coalesce(p_image_url, '')), ''),
    video_url = nullif(btrim(coalesce(p_video_url, '')), ''),
    security_rating = nullif(btrim(coalesce(p_security_rating, '')), '')
  where listing.status = 'published'
    and lower(btrim(coalesce(listing.match_title, listing.title))) = normalized_key;
  get diagnostics affected_rows = row_count;
  if affected_rows = 0 then
    insert into public.listings (match_title, title, category, description, location, price, image_url, video_url, security_rating, status)
    values (normalized_key, btrim(p_title), btrim(p_category),
      nullif(btrim(coalesce(p_description, '')), ''), nullif(btrim(coalesce(p_location, '')), ''),
      nullif(btrim(coalesce(p_price, '')), ''), nullif(btrim(coalesce(p_image_url, '')), ''),
      nullif(btrim(coalesce(p_video_url, '')), ''), nullif(btrim(coalesce(p_security_rating, '')), ''), 'published');
    affected_rows := 1;
  end if;
  return affected_rows;
end;
$$;
revoke all on function public.save_listing_by_title(text, text, text, text, text, text, text, text, text) from public, anon;
grant execute on function public.save_listing_by_title(text, text, text, text, text, text, text, text, text) to authenticated;

create or replace function public.set_user_role_by_email(p_email text, p_role text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_user_id uuid;
begin
  if (select auth.jwt() -> 'app_metadata' ->> 'role') is distinct from 'admin' then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;

  if lower(btrim(coalesce(p_role, ''))) not in ('admin', 'secretary', 'agent', 'customer', 'inactive')
    or btrim(coalesce(p_email, '')) = '' then
    raise exception 'A valid email and role are required' using errcode = '22023';
  end if;

  select id into target_user_id
  from auth.users
  where lower(email) = lower(btrim(p_email))
  limit 1;

  if target_user_id is null then
    return false;
  end if;
  if target_user_id = (select auth.uid()) then
    raise exception 'Use another administrator to change your own role' using errcode = '22023';
  end if;

  update auth.users
  set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb)
    || jsonb_build_object('role', lower(btrim(p_role)))
  where id = target_user_id;

  insert into public.agent_accounts (user_id, email, role, is_active)
  values (target_user_id, lower(btrim(p_email)), lower(btrim(p_role)), lower(btrim(p_role)) = 'agent')
  on conflict (user_id) do update
  set email = excluded.email,
      role = excluded.role,
      is_active = excluded.is_active,
      updated_at = now();

  return true;
end;
$$;

revoke all on function public.set_user_role_by_email(text, text) from public, anon;
grant execute on function public.set_user_role_by_email(text, text) to authenticated;

create table if not exists public.leasing_proposals (
  id bigint generated by default as identity primary key,
  created_by uuid not null references auth.users(id) on delete cascade,
  agent_email text,
  title text not null check (length(btrim(title)) between 1 and 160),
  location text not null check (length(btrim(location)) between 1 and 240),
  category text not null default 'real-estate'
    check (category in ('real-estate', 'residential', 'commercial', 'automobile', 'foreign-exchange', 'accommodation', 'hotel', 'travel', 'tours')),
  property_value text check (length(btrim(property_value)) between 1 and 120),
  monthly_rent text,
  description text not null check (length(btrim(description)) between 1 and 4000),
  image_url text check (image_url is null or length(image_url) <= 2000),
  video_url text check (video_url is null or length(video_url) <= 2000),
  contact_phone text check (contact_phone is null or length(contact_phone) <= 32),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  admin_note text check (admin_note is null or length(admin_note) <= 500),
  approved_listing_id bigint references public.listings(id),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id),
  reviewed_by_email text
);

alter table public.leasing_proposals
  add column if not exists category text not null default 'real-estate',
  add column if not exists property_value text,
  add column if not exists video_url text;

update public.leasing_proposals
set property_value = monthly_rent
where property_value is null;

alter table public.leasing_proposals
  alter column property_value set not null,
  alter column monthly_rent drop not null;

alter table public.leasing_proposals
  drop constraint if exists leasing_proposals_category_check,
  add constraint leasing_proposals_category_check
    check (category in ('real-estate', 'residential', 'commercial', 'automobile', 'foreign-exchange', 'accommodation', 'hotel', 'travel', 'tours'));

alter table public.leasing_proposals
  add column if not exists reviewed_by uuid references auth.users(id),
  add column if not exists reviewed_by_email text;

alter table public.leasing_proposals enable row level security;

drop policy if exists "agents can view their leasing proposals" on public.leasing_proposals;
create policy "agents can view their leasing proposals"
  on public.leasing_proposals
  for select
  to authenticated
  using (
    created_by = (select auth.uid())
    and (select auth.jwt() -> 'app_metadata' ->> 'role') = 'agent'
    and exists (select 1 from public.agent_accounts where user_id = (select auth.uid()) and is_active)
  );

drop policy if exists "admins can view all leasing proposals" on public.leasing_proposals;
create policy "admins can view all leasing proposals"
  on public.leasing_proposals
  for select
  to authenticated
  using ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "agents can submit leasing proposals" on public.leasing_proposals;
create policy "agents can submit leasing proposals"
  on public.leasing_proposals
  for insert
  to authenticated
  with check (
    created_by = (select auth.uid())
    and (select auth.jwt() -> 'app_metadata' ->> 'role') = 'agent'
    and exists (select 1 from public.agent_accounts where user_id = (select auth.uid()) and is_active)
    and status = 'pending'
    and admin_note is null
    and approved_listing_id is null
    and reviewed_at is null
    and reviewed_by is null
    and reviewed_by_email is null
  );

drop policy if exists "agents can update their pending leasing proposals" on public.leasing_proposals;
create policy "agents can update their pending leasing proposals"
  on public.leasing_proposals
  for update
  to authenticated
  using (
    created_by = (select auth.uid())
    and (select auth.jwt() -> 'app_metadata' ->> 'role') = 'agent'
    and exists (select 1 from public.agent_accounts where user_id = (select auth.uid()) and is_active)
    and status = 'pending'
  )
  with check (
    created_by = (select auth.uid())
    and (select auth.jwt() -> 'app_metadata' ->> 'role') = 'agent'
    and exists (select 1 from public.agent_accounts where user_id = (select auth.uid()) and is_active)
    and status = 'pending'
    and admin_note is null
    and approved_listing_id is null
    and reviewed_at is null
    and reviewed_by is null
    and reviewed_by_email is null
  );

drop policy if exists "agents can delete their pending leasing proposals" on public.leasing_proposals;
create policy "agents can delete their pending leasing proposals"
  on public.leasing_proposals
  for delete
  to authenticated
  using (
    created_by = (select auth.uid())
    and (select auth.jwt() -> 'app_metadata' ->> 'role') = 'agent'
    and exists (select 1 from public.agent_accounts where user_id = (select auth.uid()) and is_active)
    and status = 'pending'
  );

revoke all on table public.leasing_proposals from public, anon;
grant select, insert, delete on table public.leasing_proposals to authenticated;
grant update (title, category, location, property_value, description, image_url, video_url, contact_phone)
  on table public.leasing_proposals to authenticated;
grant usage, select on sequence public.leasing_proposals_id_seq to authenticated;

create or replace function public.set_leasing_proposal_agent_email()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  select account.email
  into new.agent_email
  from auth.users as account
  where account.id = new.created_by;
  return new;
end;
$$;

drop trigger if exists set_leasing_proposal_agent_email on public.leasing_proposals;
create trigger set_leasing_proposal_agent_email
  before insert on public.leasing_proposals
  for each row execute function public.set_leasing_proposal_agent_email();

revoke all on function public.set_leasing_proposal_agent_email() from public, anon;

create or replace function public.review_leasing_proposal(
  p_proposal_id bigint,
  p_decision text,
  p_admin_note text default null
)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  proposal public.leasing_proposals%rowtype;
  published_listing_id bigint;
  reviewer_email text;
begin
  if (select auth.jwt() -> 'app_metadata' ->> 'role') is distinct from 'admin' then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;

  if p_decision not in ('approve', 'reject') then
    raise exception 'Decision must be approve or reject' using errcode = '22023';
  end if;

  select email
  into reviewer_email
  from auth.users
  where id = (select auth.uid());

  if reviewer_email is null then
    raise exception 'Unable to identify reviewing administrator' using errcode = '22023';
  end if;

  select *
  into proposal
  from public.leasing_proposals
  where id = p_proposal_id
  for update;

  if not found or proposal.status <> 'pending' then
    raise exception 'Leasing proposal is not available for review' using errcode = '22023';
  end if;

  if p_decision = 'approve' then
    insert into public.listings (
      match_title, title, category, description, location, price, image_url, video_url,
      owner_id, agent_email, status, availability_status, is_featured
    ) values (
      'agent-lease-' || proposal.id::text,
      proposal.title,
      proposal.category,
      proposal.description,
      proposal.location,
      proposal.property_value,
      proposal.image_url,
      proposal.video_url,
      proposal.created_by,
      proposal.agent_email,
      'published',
      'available',
      false
    )
    returning id into published_listing_id;

    update public.leasing_proposals
    set status = 'approved',
        admin_note = nullif(btrim(coalesce(p_admin_note, '')), ''),
        approved_listing_id = published_listing_id,
        reviewed_at = now(),
        reviewed_by = (select auth.uid()),
        reviewed_by_email = reviewer_email
    where id = proposal.id;
  else
    update public.leasing_proposals
    set status = 'rejected',
        admin_note = nullif(btrim(coalesce(p_admin_note, '')), ''),
        reviewed_at = now(),
        reviewed_by = (select auth.uid()),
        reviewed_by_email = reviewer_email
    where id = proposal.id;
  end if;

  return published_listing_id;
end;
$$;

revoke all on function public.review_leasing_proposal(bigint, text, text) from public, anon;
grant execute on function public.review_leasing_proposal(bigint, text, text) to authenticated;
