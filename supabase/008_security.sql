-- Security tidy-up: keep costs away from attendants, and make every sale go through create_sale.
-- Run once in: Supabase -> SQL Editor -> New query
-- Run this and deploy the updated app straight after (the old app expects the old layout).

-- 1. Buying prices move to their own table that only owners can read or change
create table if not exists product_costs (
  product_id uuid primary key references products(id) on delete cascade,
  buying_price numeric(12,2) not null default 0
);

alter table product_costs enable row level security;

drop policy if exists "owner reads costs" on product_costs;
drop policy if exists "owner adds costs" on product_costs;
drop policy if exists "owner changes costs" on product_costs;
create policy "owner reads costs" on product_costs
  for select to authenticated using (is_owner());
create policy "owner adds costs" on product_costs
  for insert to authenticated with check (is_owner());
create policy "owner changes costs" on product_costs
  for update to authenticated using (is_owner()) with check (is_owner());

-- copy the existing buying prices across, then remove them from products
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'products' and column_name = 'buying_price'
  ) then
    insert into product_costs (product_id, buying_price)
    select id, buying_price from products
    on conflict (product_id) do nothing;
    alter table products drop column buying_price;
  end if;
end $$;

-- 2. What each piece cost at the time of a sale is never readable from the app
--    (reports read it through the owner-only report function)
revoke select on sale_items from authenticated, anon;
grant select (id, sale_id, variant_id, quantity, unit_price) on sale_items to authenticated;

-- 3. The stock history shows delivery costs, so only owners can read it
drop policy if exists "read movements" on stock_movements;
create policy "read movements" on stock_movements
  for select to authenticated using (is_owner());

-- 4. Sales can only be made through create_sale, which checks stock and takes
--    prices from the database. Direct inserts are no longer allowed.
drop policy if exists "record sales" on sales;
drop policy if exists "record sale items" on sale_items;

-- 5. create_sale now reads the cost from product_costs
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
  select v_sale_id, v.id, i.qty, p.selling_price, coalesce(pc.buying_price, 0)
  from (
    select (e->>'variant_id')::uuid as variant_id,
           sum((e->>'quantity')::integer) as qty
    from jsonb_array_elements(p_items) e
    group by 1
  ) i
  join variants v on v.id = i.variant_id
  join products p on p.id = v.product_id
  left join product_costs pc on pc.product_id = p.id;

  return v_sale_id;
end $$;

revoke all on function create_sale(uuid, payment_method, numeric, numeric, text, jsonb)
  from public, anon;
grant execute on function create_sale(uuid, payment_method, numeric, numeric, text, jsonb)
  to authenticated;
