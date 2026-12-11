-- Suivi des clients pour l'administration SNOWOLF : présentoirs vendus (et à qui), ventes de
-- chaque boutique, commandes reçues en direct.
--
-- Aucune donnée n'est modifiée : une fonction de lecture réservée à l'équipe SNOWOLF, et la table
-- `orders` ajoutée à la diffusion temps réel (les règles d'accès existantes s'appliquent : une
-- boutique ne reçoit que ses propres commandes, l'équipe SNOWOLF toutes).

-- Ventes nettes : ventes moins les ventes annulées (remise en stock au motif « Vente annulée »).
create function public.admin_clients_activity()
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
    'displays_total', (select count(*) from public.displays where status <> 'retired'),
    'displays_sold', (select count(*) from public.displays where status in ('assigned', 'active')),
    'displays_available', (select count(*) from public.displays where status = 'in_stock'),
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
      ) c
    ), '[]'::jsonb)
  );
end;
$$;
revoke all on function public.admin_clients_activity() from public, anon;
grant execute on function public.admin_clients_activity() to authenticated;

-- Commandes en direct : l'administration SNOWOLF est prévenue dès qu'une boutique envoie sa
-- commande (les règles de lecture des commandes filtrent ce que chacun reçoit).
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables
                     where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'orders') then
    alter publication supabase_realtime add table public.orders;
  end if;
end;
$$;
