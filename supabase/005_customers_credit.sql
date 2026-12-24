-- Customer repayments, and a view that works out what each customer owes.
-- Run once in: Supabase -> SQL Editor -> New query

create table customer_payments (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references customers(id),
  amount numeric(12,2) not null check (amount > 0),
  method payment_method not null check (method in ('cash', 'mpesa')),
  mpesa_code text,
  note text,
  received_by uuid references profiles(id) default auth.uid(),
  created_at timestamptz not null default now()
);

create index on customer_payments (customer_id);

alter table customer_payments enable row level security;

create policy "read customer payments" on customer_payments
  for select to authenticated using (true);
create policy "record customer payments" on customer_payments
  for insert to authenticated with check (true);

-- balance = credit given (sale total minus what was paid at the time) minus repayments
create or replace view customer_balances
with (security_invoker = true) as
select
  c.id as customer_id,
  coalesce((select sum(s.total - s.amount_paid) from sales s where s.customer_id = c.id), 0)
    - coalesce((select sum(p.amount) from customer_payments p where p.customer_id = c.id), 0)
    as balance,
  coalesce((select sum(s.total) from sales s where s.customer_id = c.id), 0) as total_spent,
  (select count(*) from sales s where s.customer_id = c.id) as sales_count,
  (select max(s.created_at) from sales s where s.customer_id = c.id) as last_purchase
from customers c;

grant select on customer_balances to authenticated;

-- A repayment can never be more than what the customer owes
create or replace function check_payment_not_over_balance() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_balance numeric;
begin
  select balance into v_balance from customer_balances where customer_id = new.customer_id;
  if new.amount > coalesce(v_balance, 0) then
    raise exception 'That payment is more than the balance owing (%).', coalesce(v_balance, 0);
  end if;
  return new;
end $$;

create trigger trg_check_payment_not_over_balance
before insert on customer_payments
for each row execute function check_payment_not_over_balance();
