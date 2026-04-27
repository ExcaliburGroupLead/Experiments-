-- Row-level security

alter table public.users enable row level security;
alter table public.readings enable row level security;
alter table public.entitlements enable row level security;
alter table public.shares enable row level security;
alter table public.invites enable row level security;
alter table public.compatibility_pairs enable row level security;

-- users: read self, update self
create policy users_select_self on public.users
  for select using (auth.uid() = id);
create policy users_update_self on public.users
  for update using (auth.uid() = id);

-- readings: a user reads/writes their own. Public share-slug reads happen
-- via the analyze-palm/get-reading edge function with service-role key.
create policy readings_select_own on public.readings
  for select using (auth.uid() = user_id);
create policy readings_insert_own on public.readings
  for insert with check (auth.uid() = user_id);
create policy readings_update_own on public.readings
  for update using (auth.uid() = user_id);

-- entitlements: read-only for the owner. Writes go through the
-- revenuecat-webhook edge function using the service-role key.
create policy entitlements_select_own on public.entitlements
  for select using (auth.uid() = user_id);

-- shares: owner reads/writes; public read happens via service-role in
-- the web OG renderer edge function.
create policy shares_select_owner on public.shares
  for select using (
    exists (
      select 1 from public.readings r
      where r.id = shares.reading_id and r.user_id = auth.uid()
    )
  );
create policy shares_insert_owner on public.shares
  for insert with check (
    exists (
      select 1 from public.readings r
      where r.id = shares.reading_id and r.user_id = auth.uid()
    )
  );

-- invites: inviter manages; invitee identifies via slug through the
-- accept-invite edge function.
create policy invites_select_inviter on public.invites
  for select using (auth.uid() = from_user_id or auth.uid() = accepted_user_id);
create policy invites_insert_inviter on public.invites
  for insert with check (auth.uid() = from_user_id);

-- compatibility_pairs: either party may read; writes via edge function.
create policy compat_select_party on public.compatibility_pairs
  for select using (
    auth.uid() = initiated_by_user_id
    or exists (
      select 1 from public.readings r
      where r.id in (compatibility_pairs.reading_a_id, compatibility_pairs.reading_b_id)
        and r.user_id = auth.uid()
    )
  );

-- Storage policies
-- palms/ — private, owner-only access via signed URLs
insert into storage.buckets (id, name, public)
  values ('palms', 'palms', false)
  on conflict (id) do nothing;
insert into storage.buckets (id, name, public)
  values ('share-cards', 'share-cards', true)
  on conflict (id) do nothing;

create policy "palm_owner_read" on storage.objects
  for select using (
    bucket_id = 'palms' and (storage.foldername(name))[1] = auth.uid()::text
  );
create policy "palm_owner_insert" on storage.objects
  for insert with check (
    bucket_id = 'palms' and (storage.foldername(name))[1] = auth.uid()::text
  );
create policy "palm_owner_delete" on storage.objects
  for delete using (
    bucket_id = 'palms' and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "share_cards_public_read" on storage.objects
  for select using (bucket_id = 'share-cards');
