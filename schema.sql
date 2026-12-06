-- VIT Hub production schema (Supabase/Postgres)
-- Apply in the Supabase SQL editor after creating a private project.
-- Never place the service-role key in client-side code.

create extension if not exists pgcrypto;

create type public.content_status as enum ('pending', 'approved', 'rejected', 'removed');
create type public.match_status as enum ('waiting', 'matched', 'declined', 'expired');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text check (char_length(display_name) between 2 and 40),
  year smallint check (year between 1 and 4),
  department text check (char_length(department) <= 40),
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.confessions (
  id uuid primary key default gen_random_uuid(),
  body text not null check (char_length(body) between 1 and 500),
  status public.content_status not null default 'pending',
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '48 hours'
);

create table public.brain_notes (
  id uuid primary key default gen_random_uuid(),
  body text not null check (char_length(body) between 1 and 240),
  category text check (char_length(category) <= 40),
  status public.content_status not null default 'pending',
  created_at timestamptz not null default now()
);

create table public.brain_questions (
  id uuid primary key default gen_random_uuid(),
  body text not null check (char_length(body) between 1 and 240),
  answer text,
  created_at timestamptz not null default now()
);

create table public.marketplace_listings (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) between 2 and 60),
  description text not null check (char_length(description) between 1 and 500),
  price_inr integer not null check (price_inr > 0 and price_inr < 100000),
  condition text not null check (condition in ('like_new','good','used')),
  status public.content_status not null default 'pending',
  created_at timestamptz not null default now()
);

create table public.listing_images (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.marketplace_listings(id) on delete cascade,
  storage_path text not null,
  sort_order smallint not null default 0
);

-- Private contact data is deliberately kept out of public profile/listing rows.
-- An Edge Function should read it only after the seller accepts a contact request.
create table public.private_contacts (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  instagram_handle text not null check (instagram_handle ~ '^@[A-Za-z0-9._]{1,30}$'),
  updated_at timestamptz not null default now()
);

create table public.contact_requests (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.marketplace_listings(id) on delete cascade,
  requester_id uuid not null references public.profiles(id) on delete cascade,
  accepted boolean,
  created_at timestamptz not null default now(),
  unique(listing_id, requester_id)
);

create table public.polls (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references public.profiles(id) on delete cascade,
  question text not null check (char_length(question) between 5 and 120),
  status public.content_status not null default 'pending',
  created_at timestamptz not null default now(),
  closes_at timestamptz not null default now() + interval '24 hours'
);

create table public.poll_options (
  id uuid primary key default gen_random_uuid(),
  poll_id uuid not null references public.polls(id) on delete cascade,
  label text not null check (char_length(label) between 1 and 60),
  position smallint not null check (position between 1 and 5),
  unique(poll_id, position)
);

-- The identity is kept only to enforce one vote, and is never returned in public results.
create table public.poll_votes (
  poll_id uuid not null references public.polls(id) on delete cascade,
  option_id uuid not null references public.poll_options(id) on delete cascade,
  voter_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (poll_id, voter_id)
);

create table public.match_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  looking_for text not null check (char_length(looking_for) <= 40),
  preference text not null check (preference in ('any','girl','boy')),
  status public.match_status not null default 'waiting',
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '48 hours'
);

alter table public.profiles enable row level security;
alter table public.confessions enable row level security;
alter table public.brain_notes enable row level security;
alter table public.brain_questions enable row level security;
alter table public.marketplace_listings enable row level security;
alter table public.listing_images enable row level security;
alter table public.private_contacts enable row level security;
alter table public.contact_requests enable row level security;
alter table public.polls enable row level security;
alter table public.poll_options enable row level security;
alter table public.poll_votes enable row level security;
alter table public.match_requests enable row level security;

create policy "users view only their profile" on public.profiles for select to authenticated using (id = auth.uid());
create policy "users create only their profile" on public.profiles for insert to authenticated with check (id = auth.uid() and is_admin = false);
create policy "users edit only their profile" on public.profiles for update to authenticated using (id = auth.uid());
create policy "any signed-in user may submit a confession" on public.confessions for insert to authenticated with check (true);
create policy "only approved active confessions are public" on public.confessions for select using (status = 'approved' and expires_at > now());
create policy "approved brain notes are public" on public.brain_notes for select using (status = 'approved');
create policy "signed-in users may add notes" on public.brain_notes for insert to authenticated with check (true);
create policy "approved listings are public" on public.marketplace_listings for select using (status = 'approved');
create policy "users create only their listings" on public.marketplace_listings for insert to authenticated with check (seller_id = auth.uid());
create policy "listing images follow public listings" on public.listing_images for select using (exists (select 1 from public.marketplace_listings l where l.id = listing_id and l.status = 'approved'));
create policy "signed-in users request contact" on public.contact_requests for insert to authenticated with check (requester_id = auth.uid());
create policy "approved open polls are public" on public.polls for select using (status = 'approved' and closes_at > now());
create policy "poll options are public" on public.poll_options for select using (true);
create policy "users vote once as themselves" on public.poll_votes for insert to authenticated with check (voter_id = auth.uid());
create policy "users create their own match request" on public.match_requests for insert to authenticated with check (user_id = auth.uid());
create policy "users view their own match request" on public.match_requests for select to authenticated using (user_id = auth.uid());

-- There is intentionally no SELECT policy for private_contacts. An authenticated
-- server-side function performs the seller-approved contact reveal instead.

-- Run this hourly from a server-side scheduled function, never from the browser.
-- delete from public.confessions where expires_at <= now();
-- delete from public.match_requests where expires_at <= now() and status = 'waiting';
