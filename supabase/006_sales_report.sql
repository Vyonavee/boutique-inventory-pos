-- One function that adds up the shop's sales for any period. Owner only.
-- Run once in: Supabase -> SQL Editor -> New query

create or replace function sales_report(p_from timestamptz, p_to timestamptz)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  result jsonb;
begin
  if not is_owner() then
    raise exception 'Only the owner can see reports.';
  end if;

  select jsonb_build_object(
    'summary', (
      select jsonb_build_object(
        'sales_count', count(*),
        'revenue', coalesce(sum(total), 0),
        'discounts', coalesce(sum(discount), 0),
        'cash', coalesce(sum(total) filter (where payment_method = 'cash'), 0),
        'mpesa', coalesce(sum(total) filter (where payment_method = 'mpesa'), 0),
        'credit_sales', coalesce(sum(total) filter (where payment_method = 'credit'), 0),
        'credit_given', coalesce(sum(total - amount_paid) filter (where payment_method = 'credit'), 0)
      )
      from sales
      where created_at >= p_from and created_at < p_to
    ),
    'cost', (
      select coalesce(sum(si.unit_cost * si.quantity), 0)
      from sale_items si join sales s on s.id = si.sale_id
      where s.created_at >= p_from and s.created_at < p_to
    ),
    'items_sold', (
      select coalesce(sum(si.quantity), 0)
      from sale_items si join sales s on s.id = si.sale_id
      where s.created_at >= p_from and s.created_at < p_to
    ),
    'repayments', (
      select jsonb_build_object(
        'total', coalesce(sum(amount), 0),
        'cash', coalesce(sum(amount) filter (where method = 'cash'), 0),
        'mpesa', coalesce(sum(amount) filter (where method = 'mpesa'), 0)
      )
      from customer_payments
      where created_at >= p_from and created_at < p_to
    ),
    'daily', (
      select coalesce(jsonb_agg(d order by d.day), '[]'::jsonb)
      from (
        select (s.created_at at time zone 'Africa/Nairobi')::date as day,
               sum(s.total) as revenue,
               count(*) as sales
        from sales s
        where s.created_at >= p_from and s.created_at < p_to
        group by 1
      ) d
    ),
    'top_products', (
      select coalesce(jsonb_agg(t order by t.pieces desc, t.revenue desc), '[]'::jsonb)
      from (
        select p.name,
               sum(si.quantity) as pieces,
               sum(si.unit_price * si.quantity) as revenue
        from sale_items si
        join sales s on s.id = si.sale_id
        join variants v on v.id = si.variant_id
        join products p on p.id = v.product_id
        where s.created_at >= p_from and s.created_at < p_to
        group by p.id, p.name
        order by pieces desc, revenue desc
        limit 8
      ) t
    ),
    'top_colours', (
      select coalesce(jsonb_agg(t order by t.pieces desc), '[]'::jsonb)
      from (
        select initcap(trim(v.colour)) as colour, sum(si.quantity) as pieces
        from sale_items si
        join sales s on s.id = si.sale_id
        join variants v on v.id = si.variant_id
        where s.created_at >= p_from and s.created_at < p_to
          and nullif(trim(v.colour), '') is not null
        group by initcap(trim(v.colour))
        order by pieces desc
        limit 6
      ) t
    )
  ) into result;

  return result;
end $$;

revoke all on function sales_report(timestamptz, timestamptz) from public, anon;
grant execute on function sales_report(timestamptz, timestamptz) to authenticated;
