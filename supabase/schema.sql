-- =====================================================
-- Boutique Inventory & POS - database schema (Supabase / Postgres)
-- Run this whole file once in: Supabase -> SQL Editor -> New query
-- =====================================================

-- ---------- Types ----------
create type user_role as enum ('owner', 'attendant');
create type movement_type as enum ('stock_in', 'sale', 'return', 'adjustment');
create type payment_method as enum ('cash', 'mpesa', 'credit');

-- ---------- Tables ----------

-- One row per logged-in user (linked to Supabase auth)
create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  role user_role not null default 'attendant',
  created_at timestamptz not null default now()
);

-- A product, e.g. "Floral Maxi Dress"
create table products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text,
  image_url text,
  buying_price numeric(12,2) not null default 0,
  selling_price numeric(12,2) not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- A size/colour of a product. Stock is tracked here.
create table variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products(id) on delete cascade,
  size text,
  colour text,
  sku text unique,
  stock_qty integer not null default 0,
  low_stock_threshold integer not null default 2,
  created_at timestamptz not null default now()
);

create table customers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text,
  created_at timestamptz not null default now()
);

create table sales (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid references customers(id),
  sold_by uuid references profiles(id) default auth.uid(),
  payment_method payment_method not null,
  discount numeric(12,2) not null default 0,
  total numeric(12,2) not null default 0,
  amount_paid numeric(12,2) not null default 0,
  mpesa_code text,
  created_at timestamptz not null default now()
);

create table sale_items (
  id uuid primary key default gen_random_uuid(),
  sale_id uuid not null references sales(id) on delete cascade,
  variant_id uuid not null references variants(id),
  quantity integer not null check (quantity > 0),
  unit_price numeric(12,2) not null,
  unit_cost numeric(12,2) not null default 0
);

-- Every change to stock is a row here. Quantity is signed:
-- positive = stock added, negative = stock removed.
create table stock_movements (
  id uuid primary key default gen_random_uuid(),
  variant_id uuid not null references variants(id),
  type movement_type not null,
  quantity integer not null,
  unit_cost numeric(12,2),
  note text,
  sale_id uuid references sales(id),
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);

create index on variants (product_id);
create index on sale_items (sale_id);
create index on stock_movements (variant_id);
create index on sales (created_at);

-- ---------- Triggers ----------

-- 1. Every stock movement updates the variant's stock count
create function apply_stock_movement() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update variants set stock_qty = stock_qty + new.quantity
  where id = new.variant_id;
  return new;
end $$;

create trigger trg_apply_stock_movement
after insert on stock_movements
for each row execute function apply_stock_movement();

-- 2. Every sold item creates a "sale" stock movement
create function sale_item_to_movement() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into stock_movements (variant_id, type, quantity, unit_cost, sale_id, created_by)
  values (new.variant_id, 'sale', -new.quantity, new.unit_cost, new.sale_id, auth.uid());
  return new;
end $$;

create trigger trg_sale_item_to_movement
after insert on sale_items
for each row execute function sale_item_to_movement();

-- 3. When someone signs up, create their profile.
--    The very first user becomes the owner; everyone after is an attendant.
create function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, full_name, role)
  values (
    new.id,
    new.raw_user_meta_data->>'full_name',
    case when exists (select 1 from profiles) then 'attendant'::user_role
         else 'owner'::user_role end
  );
  return new;
end $$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function handle_new_user();

-- ---------- Security (Row Level Security) ----------

create function is_owner() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'owner');
$$;

alter table profiles enable row level security;
alter table products enable row level security;
alter table variants enable row level security;
alter table customers enable row level security;
alter table sales enable row level security;
alter table sale_items enable row level security;
alter table stock_movements enable row level security;

-- profiles: see your own, owner sees all and can change roles
create policy "read own or owner reads all" on profiles
  for select to authenticated using (id = auth.uid() or is_owner());
create policy "owner updates profiles" on profiles
  for update to authenticated using (is_owner());

-- products & variants: everyone logged in can read, only owner can change
create policy "read products" on products
  for select to authenticated using (true);
create policy "owner writes products" on products
  for all to authenticated using (is_owner()) with check (is_owner());

create policy "read variants" on variants
  for select to authenticated using (true);
create policy "owner writes variants" on variants
  for all to authenticated using (is_owner()) with check (is_owner());

-- customers: staff can read, add and edit
create policy "read customers" on customers
  for select to authenticated using (true);
create policy "add customers" on customers
  for insert to authenticated with check (true);
create policy "edit customers" on customers
  for update to authenticated using (true);

-- sales & items: staff can record and read sales (no edits or deletes)
create policy "read sales" on sales
  for select to authenticated using (true);
create policy "record sales" on sales
  for insert to authenticated with check (true);

create policy "read sale items" on sale_items
  for select to authenticated using (true);
create policy "record sale items" on sale_items
  for insert to authenticated with check (true);

-- stock movements: everyone can read; only the owner adds them directly
-- (attendants' sales create movements through the trigger above)
create policy "read movements" on stock_movements
  for select to authenticated using (true);
create policy "owner adds movements" on stock_movements
  for insert to authenticated with check (is_owner());
