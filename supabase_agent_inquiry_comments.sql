-- Restrict inquiry status updates to Admin and Secretary, and enable staff-only
-- internal comments on inquiries belonging to an Agent's own listings.

drop policy if exists "agents can update inquiry status on own listings" on public.customer_requests;

revoke update on public.customer_requests from authenticated;
grant update (status) on public.customer_requests to authenticated;

drop policy if exists "staff can update customer request status" on public.customer_requests;
create policy "staff can update customer request status"
  on public.customer_requests
  for update
  to authenticated
  using ((select auth.jwt() -> 'app_metadata' ->> 'role') in ('admin', 'secretary'))
  with check ((select auth.jwt() -> 'app_metadata' ->> 'role') in ('admin', 'secretary'));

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
create policy "staff can view agent inquiry comments"
  on public.agent_inquiry_comments
  for select
  to authenticated
  using ((select auth.jwt() -> 'app_metadata' ->> 'role') in ('admin', 'secretary'));

drop policy if exists "agents can view comments on own listing inquiries" on public.agent_inquiry_comments;
create policy "agents can view comments on own listing inquiries"
  on public.agent_inquiry_comments
  for select
  to authenticated
  using (
    (select auth.jwt() -> 'app_metadata' ->> 'role') = 'agent'
    and agent_id = (select auth.uid())
    and exists (
      select 1
      from public.agent_accounts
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
create policy "agents can comment on own listing inquiries"
  on public.agent_inquiry_comments
  for insert
  to authenticated
  with check (
    (select auth.jwt() -> 'app_metadata' ->> 'role') = 'agent'
    and agent_id = (select auth.uid())
    and exists (
      select 1
      from public.agent_accounts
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
