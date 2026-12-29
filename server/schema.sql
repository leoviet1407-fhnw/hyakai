create table if not exists reservations (
  id uuid primary key, floor text not null, day text not null, start_min int not null, end_min int not null,
  guests int not null, table_id text not null, name text not null, email text not null, phone text not null, wish text not null,
  source text not null, status text not null, lang text not null default 'de', token_hash text not null unique, created_at timestamptz not null default now()
);
create index if not exists reservations_day on reservations (day);
create table if not exists attempts (key text not null, at timestamptz not null default now());
create index if not exists attempts_key on attempts (key, at);
-- Group requests from guests; the team marks them as done.
create table if not exists requests (id uuid primary key, data jsonb not null, done boolean not null default false, created_at timestamptz not null default now());
-- What the team can change, one row per part (menus, texts, hours, …) and one per unpublished draft. The version stops two people from overwriting each other.
create table if not exists menus (floor text primary key, version int not null, menu jsonb not null, updated_at timestamptz not null default now());
-- Answers to the invitation to the opening party. One per e-mail address; day is the party date the guest answered for.
create table if not exists party_guests (email text primary key, name text not null, coming boolean not null, guests int not null, day text not null, lang text not null, at timestamptz not null default now());
alter table party_guests add column if not exists start_time text not null default '';
-- Arrival time, food notes (health data, deleted after the party), whether the guest came, and the secret of the personal link for cancelling.
alter table party_guests add column if not exists slot text not null default '';
alter table party_guests add column if not exists diet text not null default '';
alter table party_guests add column if not exists came boolean not null default false;
alter table party_guests add column if not exists token text not null default gen_random_uuid()::text;
-- Photos added by the team, already made smaller.
create table if not exists photos (id uuid primary key, data bytea not null, created_at timestamptz not null default now());
create table if not exists settings (key text primary key, value text not null);
-- What was live after each publication, so the team can go back. The newest 50 are kept.
create table if not exists versions (id serial primary key, created_at timestamptz not null default now(), changed jsonb not null, content jsonb not null);
-- The team's side: a note, a counter against overwriting, more links for the same guest, the reminder. table_id is no longer used.
alter table reservations alter column table_id set default '';
alter table reservations add column if not exists note text not null default '';
alter table reservations add column if not exists rev int not null default 1;
alter table reservations add column if not exists links text[] not null default '{}';
alter table reservations add column if not exists reminded boolean not null default false;
-- Times without online bookings. floor '' means both.
create table if not exists blocks (id uuid primary key, floor text not null, day text not null, start_min int not null, end_min int not null, note text not null default '');
-- The newsletter. confirmed stays empty until the guest presses the link in the first e-mail. Who leaves is deleted; only a fingerprint of the address stays, so an import cannot bring them back.
create table if not exists news_people (id uuid primary key, email text not null unique, name text not null default '', groups text[] not null default '{}', lang text not null, token text not null unique, asked timestamptz not null default now(), confirmed timestamptz);
create table if not exists news_left (mark text primary key, at timestamptz not null default now());
-- status: entwurf, geplant, sendet, angehalten, gesendet. busy: until when somebody is sending it right now. groups empty: everybody.
create table if not exists newsletters (id uuid primary key, rev int not null default 1, name text not null default '', subject text not null, preview text not null, named boolean not null default false, lock text not null default '', blocks jsonb not null, groups text[] not null default '{}', lang text not null default '', status text not null default 'entwurf', changed timestamptz not null default now(), plan timestamptz, started timestamptz, busy timestamptz, problem text not null default '');
-- Who got which one. id is the key in the picture and links of that e-mail. status: sending (no answer yet), sent, refused. auto: only opened by Apple's servers so far.
create table if not exists news_sends (id uuid primary key, newsletter uuid not null, person uuid not null, status text not null, at timestamptz not null default now(), opened timestamptz, auto boolean not null default false, clicks int[] not null default '{}', gone boolean not null default false, unique (newsletter, person));
create index if not exists news_sends_person on news_sends (person);
