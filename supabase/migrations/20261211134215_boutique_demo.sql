-- Boutique de démonstration (compte de vérification Apple, présentations) : elle fonctionne comme
-- une vraie boutique mais n'entre pas dans les chiffres de l'administration SNOWOLF (tableau de
-- bord, « Clients et ventes »). Ses commandes restent visibles dans Commandes, pour être traitées
-- ou annulées comme les autres.

alter table public.shops add column is_demo boolean not null default false;
comment on column public.shops.is_demo is
  'Boutique de démonstration : exclue des statistiques de l''administration.';

create or replace function public.admin_clients_activity()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_today timestamptz := ((now() at time zone 'Europe/Paris')::date)::timestamp at time zone 'Europe/Paris';
begin
  if not private.is_platform_staff() then
    raise exception 'GH_FORBIDDEN' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'displays_total', (select count(*) from public.displays d0 where not exists (select 1 from public.shops s0 where s0.id = d0.shop_id and s0.is_demo) and d0.status <> 'retired'),
    'displays_sold', (select count(*) from public.displays d0 where not exists (select 1 from public.shops s0 where s0.id = d0.shop_id and s0.is_demo) and d0.status in ('assigned', 'active')),
    'displays_available', (select count(*) from public.displays d0 where not exists (select 1 from public.shops s0 where s0.id = d0.shop_id and s0.is_demo) and d0.status = 'in_stock'),
    'clients', coalesce((
      select jsonb_agg(to_jsonb(c) order by c.sold_30d desc, c.sold_total desc, c.name)
      from (
        select
          sh.id as shop_id,
          sh.name,
          sh.city,
          sh.status,
          sh.created_at,
          sh.activated_at,
          (select pr.full_name
             from public.shop_members m
             left join public.profiles pr on pr.id = m.user_id
            where m.shop_id = sh.id and m.is_owner
            order by m.created_at
            limit 1) as owner_name,
          (select count(*) from public.shop_members m
            where m.shop_id = sh.id and m.status = 'active') as members,
          (select max(u.last_sign_in_at)
             from public.shop_members m
             join auth.users u on u.id = m.user_id
            where m.shop_id = sh.id) as last_seen_at,
          coalesce((
            select jsonb_agg(jsonb_build_object('id', d.id, 'code', d.code, 'assigned_at', d.assigned_at)
                             order by d.code)
            from public.displays d
            where d.shop_id = sh.id and d.status <> 'retired'
          ), '[]'::jsonb) as displays,
          s.sold_total,
          s.sold_30d,
          s.sold_7d,
          s.sold_today,
          s.last_sale_at,
          (select coalesce(sum(sl.quantity), 0) from public.stock_levels sl
            where sl.shop_id = sh.id) as stock_units,
          (select count(*) from public.stock_levels sl
            where sl.shop_id = sh.id and sl.quantity <= sl.alert_threshold) as stock_alerts,
          (select count(*) from public.orders o
            where o.shop_id = sh.id and o.status in ('submitted', 'confirmed', 'shipped')) as orders_open,
          (select count(*) from public.orders o
            where o.shop_id = sh.id and o.status not in ('draft', 'cancelled')) as orders_total
        from public.shops sh
        cross join lateral (
          select
            coalesce(sum(-m.quantity_delta), 0)::integer as sold_total,
            coalesce(sum(-m.quantity_delta) filter (where m.performed_at >= now() - interval '30 days'), 0)::integer as sold_30d,
            coalesce(sum(-m.quantity_delta) filter (where m.performed_at >= now() - interval '7 days'), 0)::integer as sold_7d,
            coalesce(sum(-m.quantity_delta) filter (where m.performed_at >= v_today), 0)::integer as sold_today,
            max(m.performed_at) filter (where m.movement_type = 'sale') as last_sale_at
          from public.stock_movements m
          where m.shop_id = sh.id
            and (m.movement_type = 'sale'
                 or (m.movement_type = 'manual_in' and m.reason = 'Vente annulée'))
        ) s
        where not sh.is_demo
      ) c
    ), '[]'::jsonb)
  );
end;
$$;

create or replace function public.admin_get_overview()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_platform_staff() then
    raise exception 'GH_FORBIDDEN' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'shops_total', (select count(*) from public.shops where not is_demo),
    'shops_active', (select count(*) from public.shops where status = 'active' and not is_demo),
    'shops_pending', (select count(*) from public.shops where status = 'provisioned' and not is_demo),
    'displays_total', (select count(*) from public.displays d where status <> 'retired' and not exists (select 1 from public.shops s0 where s0.id = d.shop_id and s0.is_demo)),
    'displays_available', (select count(*) from public.displays where status = 'in_stock'),
    'orders_to_process', (select count(*) from public.orders where status in ('submitted', 'confirmed')),
    'orders_submitted', (select count(*) from public.orders where status = 'submitted'),
    'orders_confirmed', (select count(*) from public.orders where status = 'confirmed'),
    'orders_shipped', (select count(*) from public.orders where status = 'shipped'),
    'sales_7d', (
      select coalesce(-sum(quantity_delta), 0) from public.stock_movements
      where movement_type = 'sale' and performed_at >= now() - interval '7 days'
        and not exists (select 1 from public.shops s0 where s0.id = stock_movements.shop_id and s0.is_demo)
    ),
    'stock_units', (select coalesce(sum(quantity), 0) from public.stock_levels l where not exists (select 1 from public.shops s0 where s0.id = l.shop_id and s0.is_demo)),
    'stock_alerts', (select count(*) from public.stock_levels l where quantity <= alert_threshold and not exists (select 1 from public.shops s0 where s0.id = l.shop_id and s0.is_demo)),
    'users_total', (select count(distinct user_id) from public.shop_members m where status = 'active' and not exists (select 1 from public.shops s0 where s0.id = m.shop_id and s0.is_demo)),
    'deletion_requests_pending', (select count(*) from public.account_deletion_requests where status = 'pending'),
    'catalog_products', (select count(*) from public.products where status = 'active'),
    'catalog_models', (select count(*) from public.device_models),
    'catalog_flagged', (select count(*) from public.compatibilities where status = 'flagged'),
    'catalog_issues_open', (select count(*) from public.catalog_issues where status = 'open'),
    'products_unpriced', (select count(*) from public.products where status = 'active' and unit_price_cents is null),
    'catalog_alerts_open', (select count(*) from private.catalog_alerts where status = 'open'),
    'catalog_blocks_active', (
      select count(*) from private.catalog_alerts where status = 'open' and blocked_until > now()
    )
  );
end;
$$;
