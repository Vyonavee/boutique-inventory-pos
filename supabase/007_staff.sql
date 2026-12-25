-- Staff management: approval of new accounts, switching people off, protecting the owner.
-- Run once in: Supabase -> SQL Editor -> New query
-- Run this BEFORE opening the updated app.

-- 1. Each person can be active or switched off, and we keep their email for the Staff screen
alter table profiles add column if not exists active boolean not null default true;
alter table profiles add column if not exists email text;

update profiles p set email = u.email
from auth.users u
where u.id = p.id and p.email is null;

-- 2. New sign-ups: the very first becomes the active owner.
--    Everyone after waits for the owner's approval.
create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_first boolean := not exists (select 1 from profiles);
begin
  insert into profiles (id, full_name, email, role, active)
  values (
    new.id,
    new.raw_user_meta_data->>'full_name',
    new.email,
    case when v_first then 'owner'::user_role else 'attendant'::user_role end,
    v_first
  );
  return new;
end $$;

-- 3. Helpers used by the security rules
create or replace function is_owner() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from profiles where id = auth.uid() and role = 'owner' and active
  );
$$;

create or replace function is_active_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and active);
$$;

-- 4. A switched-off account can no longer read or record anything
drop policy if exists "read products" on products;
create policy "read products" on products
  for select to authenticated using (is_active_staff());

drop policy if exists "read variants" on variants;
create policy "read variants" on variants
  for select to authenticated using (is_active_staff());

drop policy if exists "read customers" on customers;
drop policy if exists "add customers" on customers;
drop policy if exists "edit customers" on customers;
create policy "read customers" on customers
  for select to authenticated using (is_active_staff());
create policy "add customers" on customers
  for insert to authenticated with check (is_active_staff());
create policy "edit customers" on customers
  for update to authenticated using (is_active_staff());

drop policy if exists "read sales" on sales;
drop policy if exists "record sales" on sales;
create policy "read sales" on sales
  for select to authenticated using (is_active_staff());
create policy "record sales" on sales
  for insert to authenticated with check (is_active_staff());

drop policy if exists "read sale items" on sale_items;
drop policy if exists "record sale items" on sale_items;
create policy "read sale items" on sale_items
  for select to authenticated using (is_active_staff());
create policy "record sale items" on sale_items
  for insert to authenticated with check (is_active_staff());

drop policy if exists "read movements" on stock_movements;
create policy "read movements" on stock_movements
  for select to authenticated using (is_active_staff());

drop policy if exists "read customer payments" on customer_payments;
drop policy if exists "record customer payments" on customer_payments;
create policy "read customer payments" on customer_payments
  for select to authenticated using (is_active_staff());
create policy "record customer payments" on customer_payments
  for insert to authenticated with check (is_active_staff());

-- 5. The shop can never be left without an active owner
create or replace function protect_last_owner() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.role = 'owner' and old.active
     and (new.role <> 'owner' or not new.active)
     and not exists (
       select 1 from profiles where role = 'owner' and active and id <> old.id
     ) then
    raise exception 'There must always be at least one active owner.';
  end if;
  return new;
end $$;

drop trigger if exists trg_protect_last_owner on profiles;
create trigger trg_protect_last_owner
before update on profiles
for each row execute function protect_last_owner();

-- 6. Making a sale also checks that the account is switched on
create or replace function create_sale(
  p_customer_id uuid,
  p_payment_method payment_method,
  p_discount numeric,
  p_amount_paid numeric,
  p_mpesa_code text,
  p_items jsonb
) returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sale_id uuid;
  v_row record;
  v_subtotal numeric(12,2) := 0;
  v_discount numeric(12,2);
  v_total numeric(12,2);
  v_paid numeric(12,2);
  v_found integer := 0;
  v_expected integer;
begin
  if auth.uid() is null then
    raise exception 'You need to be signed in to make a sale.';
  end if;
  if not is_active_staff() then
    raise exception 'Your account is switched off. Ask the owner to approve it.';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array'
     or jsonb_array_length(p_items) = 0 then
    raise exception 'The sale has no items.';
  end if;
  if exists (
    select 1 from jsonb_array_elements(p_items) e
    where coalesce((e->>'quantity')::integer, 0) < 1
  ) then
    raise exception 'Every item needs a quantity of 1 or more.';
  end if;
  if p_payment_method = 'credit' and p_customer_id is null then
    raise exception 'Choose a customer for a credit sale.';
  end if;

  select count(distinct e->>'variant_id') into v_expected
  from jsonb_array_elements(p_items) e;

  -- Lock each item while we check it, so two sales cannot take the last piece together
  for v_row in
    select v.id, v.stock_qty, v.active as variant_active,
           p.active as product_active, p.name, p.selling_price, i.qty
    from (
      select (e->>'variant_id')::uuid as variant_id,
             sum((e->>'quantity')::integer) as qty
      from jsonb_array_elements(p_items) e
      group by 1
    ) i
    join variants v on v.id = i.variant_id
    join products p on p.id = v.product_id
    for update of v
  loop
    v_found := v_found + 1;
    if not v_row.variant_active or not v_row.product_active then
      raise exception '% is no longer on sale.', v_row.name;
    end if;
    if v_row.stock_qty < v_row.qty then
      raise exception 'Not enough stock for %: only % left.', v_row.name, v_row.stock_qty;
    end if;
    v_subtotal := v_subtotal + v_row.selling_price * v_row.qty;
  end loop;

  if v_found <> v_expected then
    raise exception 'One of the items could not be found.';
  end if;

  v_discount := coalesce(p_discount, 0);
  if v_discount < 0 or v_discount > v_subtotal then
    raise exception 'The discount is not valid.';
  end if;
  v_total := v_subtotal - v_discount;

  if p_payment_method = 'credit' then
    v_paid := coalesce(p_amount_paid, 0);
    if v_paid < 0 or v_paid > v_total then
      raise exception 'The amount paid now is not valid.';
    end if;
  else
    v_paid := v_total;
  end if;

  insert into sales (customer_id, sold_by, payment_method, discount, total, amount_paid, mpesa_code)
  values (p_customer_id, auth.uid(), p_payment_method, v_discount, v_total, v_paid,
          nullif(trim(p_mpesa_code), ''))
  returning id into v_sale_id;

  insert into sale_items (sale_id, variant_id, quantity, unit_price, unit_cost)
  select v_sale_id, v.id, i.qty, p.selling_price, p.buying_price
  from (
    select (e->>'variant_id')::uuid as variant_id,
           sum((e->>'quantity')::integer) as qty
    from jsonb_array_elements(p_items) e
    group by 1
  ) i
  join variants v on v.id = i.variant_id
  join products p on p.id = v.product_id;

  return v_sale_id;
end $$;

revoke all on function create_sale(uuid, payment_method, numeric, numeric, text, jsonb)
  from public, anon;
grant execute on function create_sale(uuid, payment_method, numeric, numeric, text, jsonb)
  to authenticated;
