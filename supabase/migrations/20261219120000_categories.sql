-- Categories for todos, shared by the phone app and the web app.
--
-- A person makes categories (like "🛒 Groceries") and puts todos in them. Each
-- category row belongs to one user, like a todo; row level security lets people
-- read and change only their own. A todo names its category in category_id.

-- Categories ------------------------------------------------------------------

create table public.categories (
  -- The apps make their own ids (so a category made offline already has one),
  -- unique per user.
  id text not null,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- Up to 30 characters as a person sees them in the apps. An emoji can take
  -- several code points, so the database only keeps it from running away.
  name text not null check (char_length(btrim(name)) between 1 and 400),
  description text not null default '' check (char_length(description) <= 200),
  -- A preset's name, like 'orange', or a custom color as '#rrggbb'.
  color text not null default 'orange' check (color ~ '^(#[0-9a-f]{6}|[a-z]{1,20})$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Set instead of deleting the row, so a delete reaches the user's other devices.
  deleted_at timestamptz,
  primary key (user_id, id)
);

comment on table public.categories is
  'Todo app: one row per category, owned by user_id. Synced from the phone and the web app; deleted_at marks deletes.';

-- For "what changed since" when the phone syncs.
create index categories_user_id_updated_at_idx on public.categories (user_id, updated_at);

create trigger categories_set_updated_at
  before insert or update on public.categories
  for each row execute function public.set_updated_at();

alter table public.categories enable row level security;

create policy "Users can read their own categories"
  on public.categories for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can add their own categories"
  on public.categories for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can change their own categories"
  on public.categories for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own categories"
  on public.categories for delete to authenticated
  using ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.categories to authenticated;

-- A todo's category -----------------------------------------------------------

-- The id of one of the user's categories, or null for none. There's no foreign
-- key: the phone can sync a todo before the category it's in, and a deleted
-- category only gets deleted_at, so the apps read a todo whose category is
-- missing or deleted as being in none.
alter table public.todos add column category_id text;

comment on column public.todos.category_id is
  'The id of the user''s category the todo is in (public.categories.id), or null for none.';
