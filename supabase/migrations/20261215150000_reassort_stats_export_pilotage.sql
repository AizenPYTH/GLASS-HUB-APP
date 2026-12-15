-- Réassort en un geste, statistiques de la boutique, export comptable et pilotage SNOWOLF.
--
-- Aucune donnée existante n'est modifiée. Seules écritures possibles :
--   * `fill_restock_cart` remplit le panier du présentoir (comme « Ajouter au panier ») ;
--   * `create_export_ticket` crée un ticket d'export à usage unique, valable 5 minutes, échangé
--     contre le fichier CSV par la fonction serveur `export-csv` (supabase/functions).
--
-- Ventes nettes : ventes moins ventes annulées (remise en stock au motif « Vente annulée »).

-- ─── Étiquette d'une case, telle qu'imprimée sur le présentoir ─────────────
-- Miroir de `slotLabel` (src/features/stock/physical-layout.ts) : rangée iPhone (cases 1 à 15,
-- 83 et 84) sous son étiquette, les autres cases sous leur numéro.
create function private.slot_label(p_slot integer)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when p_slot is null then ''
    when p_slot between 1 and 15 then (array[
      'IP6/7/8', 'IP6P 7P/8P', 'IP11PRO XS', 'IP11XR', 'IP11PM XSM', 'IP12 12PRO', 'IP12PM',
      'IP14 13PRO/13', 'IP14PL 13PM', '14PRO 15/16', 'IP14PM 15PL/16PL', '16PRO/17/17PRO 18/18PRO',
      '16PM/17PM 18PM', '15PRO', '15PM'
    ])[p_slot]
    when p_slot = 83 then '17AIR'
    when p_slot = 84 then '18DUO'
    else p_slot::text
  end;
$$;
revoke all on function private.slot_label(integer) from public, anon, authenticated;

-- ─── 1. Plan de réassort d'un présentoir ──────────────────────────────────
-- Par case : stock, quantités déjà commandées (envoyées, confirmées ou expédiées), ventes nettes
-- des 28 derniers jours et rythme quotidien. Une case est à recommander si, en comptant ce qui
-- arrive, elle est sous son seuil d'alerte, ou si au rythme actuel elle y sera dans 14 jours
-- (délai de réception). Quantité proposée : jusqu'à la cible de la case (10 vitres au plus).
create function private.restock_plan(p_display_id uuid)
returns table (
  product_id uuid,
  slot_number integer,
  main_model text,
  quantity integer,
  alert_threshold integer,
  incoming integer,
  sold_28d integer,
  days_left numeric,
  suggested integer,
  reason text
)
language sql
stable
security definer
set search_path = ''
as $$
  with base as (
    select
      sl.product_id,
      slot.slot_number,
      p.supplier_main_model as main_model,
      sl.quantity,
      sl.alert_threshold,
      least(coalesce(sl.target_quantity, 10), 10) as goal,
      coalesce((
        select sum(oi.quantity)
        from public.orders o
        join public.order_items oi on oi.order_id = o.id
        where o.display_id = sl.display_id
          and o.status in ('submitted', 'confirmed', 'shipped')
          and oi.product_id = sl.product_id
      ), 0)::integer as incoming,
      greatest(coalesce((
        select sum(-m.quantity_delta)
        from public.stock_movements m
        where m.display_id = sl.display_id
          and m.product_id = sl.product_id
          and m.performed_at >= now() - interval '28 days'
          and (m.movement_type = 'sale'
               or (m.movement_type = 'manual_in' and m.reason = 'Vente annulée'))
      ), 0), 0)::integer as sold_28d
    from public.stock_levels sl
    join public.displays d on d.id = sl.display_id
    join public.products p on p.id = sl.product_id and p.status = 'active'
    cross join lateral (
      select min(s.slot_number) as slot_number
      from public.display_layout_slots s
      where s.layout_id = d.layout_id and s.product_id = sl.product_id
    ) slot
    where sl.display_id = p_display_id
      and slot.slot_number is not null
  ), computed as (
    select
      b.*,
      b.quantity + b.incoming as available,
      b.sold_28d / 28.0 as rate
    from base b
  ), planned as (
    select
      c.*,
      greatest(c.goal - c.available,
               case when c.available <= c.alert_threshold then 1 else 0 end) as qty
    from computed c
    where c.available <= c.alert_threshold
       or c.available - c.rate * 14 <= c.alert_threshold
  )
  select
    pl.product_id,
    pl.slot_number,
    pl.main_model,
    pl.quantity,
    pl.alert_threshold,
    pl.incoming,
    pl.sold_28d,
    case when pl.rate > 0 then round(pl.available / pl.rate, 1) end as days_left,
    pl.qty::integer as suggested,
    case
      when pl.quantity <= 0 then 'empty'
      when pl.available <= pl.alert_threshold then 'threshold'
      else 'pace'
    end as reason
  from planned pl
  where pl.qty > 0
  order by (pl.quantity <= 0) desc,
           (pl.available - pl.rate * 14) - pl.alert_threshold,
           pl.slot_number;
$$;
revoke all on function private.restock_plan(uuid) from public, anon, authenticated;

-- Suggestions de réassort, visibles par toute l'équipe de la boutique (comme le stock).
create function public.restock_suggestions(p_display_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_shop uuid := private.display_shop(p_display_id);
begin
  if v_shop is null then
    raise exception 'GH_DISPLAY_NOT_FOUND';
  end if;
  if not (private.has_shop_permission(v_shop, 'stock.read') or private.is_platform_staff()) then
    raise exception 'GH_FORBIDDEN' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(to_jsonb(r) - 'ord' order by r.ord)
    from private.restock_plan(p_display_id) with ordinality as r(
      product_id, slot_number, main_model, quantity, alert_threshold, incoming, sold_28d,
      days_left, suggested, reason, ord)
  ), '[]'::jsonb);
end;
$$;
revoke all on function public.restock_suggestions(uuid) from public, anon;
grant execute on function public.restock_suggestions(uuid) to authenticated;

-- « Recommander ce qui manque » : chaque case à recommander est mise au panier à la quantité
-- proposée (une quantité déjà plus grande dans le panier est conservée). Tout ou rien.
create function public.fill_restock_cart(p_display_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_shop uuid := private.display_shop(p_display_id);
  v_refs integer := 0;
  v_units integer := 0;
  v_current integer;
  r record;
begin
  if v_shop is null then
    raise exception 'GH_DISPLAY_NOT_FOUND';
  end if;
  if not private.has_shop_permission(v_shop, 'order.manage') then
    raise exception 'GH_FORBIDDEN' using errcode = '42501';
  end if;
  for r in select * from private.restock_plan(p_display_id) loop
    v_current := null;
    select oi.quantity into v_current
    from public.order_items oi
    join public.orders o on o.id = oi.order_id
    where o.display_id = p_display_id and o.status = 'draft' and oi.product_id = r.product_id;
    if coalesce(v_current, 0) < r.suggested then
      perform public.set_cart_item(p_display_id, r.product_id, r.suggested);
      v_refs := v_refs + 1;
      v_units := v_units + r.suggested - coalesce(v_current, 0);
    end if;
  end loop;
  if v_refs > 0 then
    perform private.log_audit(v_shop, 'order.restock_filled', 'display', p_display_id::text,
      jsonb_build_object('references', v_refs, 'units', v_units));
  end if;
  return jsonb_build_object('references', v_refs, 'units', v_units);
end;
$$;
revoke all on function public.fill_restock_cart(uuid) from public, anon;
grant execute on function public.fill_restock_cart(uuid) to authenticated;

-- ─── 2. Statistiques de la boutique ───────────────────────────────────────
-- 12 semaines (du lundi) et 12 mois, heure de Paris. Chiffre d'affaires : ventes nettes × prix de
-- vente actuel de la boutique ; coût : ventes nettes × prix d'achat SNOWOLF quand il est fixé.
-- Réservé au propriétaire (et à l'équipe SNOWOLF).
create function public.shop_sales_stats(p_shop_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_local timestamp := now() at time zone 'Europe/Paris';
  v_week0 date := date_trunc('week', v_local)::date;
  v_month0 date := date_trunc('month', v_local)::date;
  v_since timestamptz := ((v_month0 - interval '11 months')::timestamp at time zone 'Europe/Paris');
  v_since_week timestamptz := ((v_week0 - interval '11 weeks')::timestamp at time zone 'Europe/Paris');
begin
  if not (private.has_shop_permission(p_shop_id, 'activity.read') or private.is_platform_staff()) then
    raise exception 'GH_FORBIDDEN' using errcode = '42501';
  end if;
  return (
    with sales as (
      select
        (m.performed_at at time zone 'Europe/Paris') as local_at,
        m.performed_at,
        m.product_id,
        -m.quantity_delta as units,
        sp.price_cents,
        p.unit_price_cents
      from public.stock_movements m
      join public.products p on p.id = m.product_id
      left join public.shop_prices sp on sp.shop_id = m.shop_id and sp.product_id = m.product_id
      where m.shop_id = p_shop_id
        and m.performed_at >= least(v_since, v_since_week)
        and (m.movement_type = 'sale'
             or (m.movement_type = 'manual_in' and m.reason = 'Vente annulée'))
    ),
    weeks as (
      select w::date as start from generate_series(v_week0 - interval '11 weeks', v_week0, interval '1 week') w
    ),
    months as (
      select mo::date as start from generate_series(v_month0 - interval '11 months', v_month0, interval '1 month') mo
    )
    select jsonb_build_object(
      'weeks', (
        select jsonb_agg(x.j order by x.start)
        from (
          select w.start, jsonb_build_object(
            'start', w.start,
            'units', coalesce(sum(s.units), 0),
            'revenue_cents', coalesce(sum(s.units * s.price_cents) filter (where s.price_cents is not null), 0),
            'unpriced_units', coalesce(sum(s.units) filter (where s.price_cents is null), 0),
            'cost_cents', coalesce(sum(s.units * s.unit_price_cents) filter (where s.unit_price_cents is not null), 0),
            'uncosted_units', coalesce(sum(s.units) filter (where s.unit_price_cents is null), 0)
          ) as j
          from weeks w
          left join sales s on s.local_at >= w.start and s.local_at < w.start + 7
          group by w.start
        ) x
      ),
      'months', (
        select jsonb_agg(x.j order by x.start)
        from (
          select mo.start, jsonb_build_object(
            'start', mo.start,
            'units', coalesce(sum(s.units), 0),
            'revenue_cents', coalesce(sum(s.units * s.price_cents) filter (where s.price_cents is not null), 0),
            'unpriced_units', coalesce(sum(s.units) filter (where s.price_cents is null), 0),
            'cost_cents', coalesce(sum(s.units * s.unit_price_cents) filter (where s.unit_price_cents is not null), 0),
            'uncosted_units', coalesce(sum(s.units) filter (where s.unit_price_cents is null), 0)
          ) as j
          from months mo
          left join sales s on s.local_at >= mo.start and s.local_at < (mo.start + interval '1 month')
          group by mo.start
        ) x
      ),
      'top_models', coalesce((
        select jsonb_agg(t order by t.units desc, t.display_name)
        from (
          select dm.display_name, b.name as brand, sum(-m.quantity_delta)::integer as units
          from public.stock_movements m
          join public.sale_models sm on sm.movement_id = m.id
          join public.device_models dm on dm.id = sm.device_model_id
          left join public.brands b on b.id = dm.brand_id
          where m.shop_id = p_shop_id
            and m.movement_type = 'sale'
            and m.performed_at >= now() - interval '30 days'
          group by dm.id, dm.display_name, b.name
          order by units desc, dm.display_name
          limit 5
        ) t
      ), '[]'::jsonb),
      'top_references', coalesce((
        select jsonb_agg(t order by t.units desc, t.slot_number)
        from (
          select s.product_id,
                 (select min(ls.slot_number) from public.display_layout_slots ls
                    join public.displays d on d.layout_id = ls.layout_id
                   where ls.product_id = s.product_id and d.shop_id = p_shop_id) as slot_number,
                 max(p.supplier_main_model) as main_model,
                 sum(s.units)::integer as units
          from sales s
          join public.products p on p.id = s.product_id
          where s.performed_at >= now() - interval '30 days'
          group by s.product_id
          having sum(s.units) > 0
          order by units desc
          limit 5
        ) t
      ), '[]'::jsonb),
      'has_purchase_prices', exists (
        select 1 from public.products p where p.status = 'active' and p.unit_price_cents is not null
      ),
      'has_shop_prices', exists (select 1 from public.shop_prices sp where sp.shop_id = p_shop_id)
    )
  );
end;
$$;
revoke all on function public.shop_sales_stats(uuid) from public, anon;
grant execute on function public.shop_sales_stats(uuid) to authenticated;

-- ─── 3. Export comptable (CSV, séparateur « ; », lisible par Excel en français) ──
create function private.csv_field(p_value text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when p_value is null then ''
    when p_value ~ '[;"\r\n]' then '"' || replace(p_value, '"', '""') || '"'
    else p_value
  end;
$$;
revoke all on function private.csv_field(text) from public, anon, authenticated;

create function private.csv_money(p_cents numeric)
returns text
language sql
immutable
set search_path = ''
as $$
  select case when p_cents is null then ''
              else replace(to_char(p_cents / 100.0, 'FM9999999990.00'), '.', ',') end;
$$;
revoke all on function private.csv_money(numeric) from public, anon, authenticated;

-- Ventes ou commandes d'un mois (heure de Paris), une ligne par vente ou par ligne de commande.
create function private.month_csv(p_shop_id uuid, p_kind text, p_month date)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_start timestamptz := (date_trunc('month', p_month)::timestamp at time zone 'Europe/Paris');
  v_end timestamptz := ((date_trunc('month', p_month) + interval '1 month')::timestamp at time zone 'Europe/Paris');
  v_lines text;
begin
  if p_kind = 'sales' then
    select string_agg(line, E'\r\n' order by at, id) into v_lines
    from (
      select m.performed_at as at, m.id,
        concat_ws(';',
          to_char(m.performed_at at time zone 'Europe/Paris', 'DD/MM/YYYY'),
          to_char(m.performed_at at time zone 'Europe/Paris', 'HH24:MI'),
          private.csv_field(d.code),
          private.csv_field(private.slot_label(slot.slot_number)),
          private.csv_field(model.name),
          case when m.movement_type = 'sale' then 'Vente' else 'Vente annulée' end,
          (-m.quantity_delta)::text,
          private.csv_money(sp.price_cents),
          private.csv_money((-m.quantity_delta)::bigint * sp.price_cents)
        ) as line
      from public.stock_movements m
      join public.displays d on d.id = m.display_id
      left join public.shop_prices sp on sp.shop_id = m.shop_id and sp.product_id = m.product_id
      cross join lateral (
        select min(s.slot_number) as slot_number from public.display_layout_slots s
        where s.layout_id = d.layout_id and s.product_id = m.product_id
      ) slot
      left join lateral (
        select case
                 when b.name is null or dm.display_name ilike b.name || '%' then dm.display_name
                 else b.name || ' ' || dm.display_name
               end as name
        from public.sale_models sm
        join public.device_models dm on dm.id = sm.device_model_id
        left join public.brands b on b.id = dm.brand_id
        where sm.movement_id = m.id
        limit 1
      ) model on true
      where m.shop_id = p_shop_id
        and m.performed_at >= v_start and m.performed_at < v_end
        and (m.movement_type = 'sale'
             or (m.movement_type = 'manual_in' and m.reason = 'Vente annulée'))
    ) x;
    return concat_ws(E'\r\n',
      'Date;Heure;Présentoir;Case;Modèle vendu;Opération;Quantité;Prix de vente unitaire;Montant',
      v_lines,
      (select concat_ws(';', '', '', '', '', '', 'Total',
                coalesce(sum(-m.quantity_delta), 0)::text, '',
                private.csv_money(coalesce(sum((-m.quantity_delta)::bigint * sp.price_cents), 0)))
         from public.stock_movements m
         left join public.shop_prices sp on sp.shop_id = m.shop_id and sp.product_id = m.product_id
        where m.shop_id = p_shop_id
          and m.performed_at >= v_start and m.performed_at < v_end
          and (m.movement_type = 'sale'
               or (m.movement_type = 'manual_in' and m.reason = 'Vente annulée')))
    ) || E'\r\n';
  elsif p_kind = 'orders' then
    select string_agg(line, E'\r\n' order by at, ref, slot_number) into v_lines
    from (
      select o.submitted_at as at, o.reference as ref, slot.slot_number,
        concat_ws(';',
          private.csv_field(o.reference),
          to_char(o.submitted_at at time zone 'Europe/Paris', 'DD/MM/YYYY'),
          case o.status::text
            when 'submitted' then 'Envoyée' when 'confirmed' then 'Confirmée'
            when 'shipped' then 'Expédiée' when 'received' then 'Reçue'
            when 'cancelled' then 'Annulée' else o.status::text end,
          private.csv_field(d.code),
          private.csv_field(private.slot_label(slot.slot_number)),
          oi.quantity::text,
          coalesce(oi.quantity_received::text, ''),
          private.csv_money(oi.unit_price_cents),
          private.csv_money(oi.quantity::bigint * oi.unit_price_cents)
        ) as line
      from public.orders o
      join public.order_items oi on oi.order_id = o.id
      join public.displays d on d.id = o.display_id
      cross join lateral (
        select min(s.slot_number) as slot_number from public.display_layout_slots s
        where s.layout_id = d.layout_id and s.product_id = oi.product_id
      ) slot
      where o.shop_id = p_shop_id
        and o.status <> 'draft'
        and o.submitted_at >= v_start and o.submitted_at < v_end
    ) x;
    return concat_ws(E'\r\n',
      'Référence;Envoyée le;Statut;Présentoir;Case;Quantité commandée;Quantité reçue;Prix unitaire HT;Montant HT',
      v_lines,
      (select concat_ws(';', 'Total', '', '', '', '', coalesce(sum(oi.quantity), 0)::text, '', '',
                private.csv_money(coalesce(sum(oi.quantity::bigint * oi.unit_price_cents), 0)))
         from public.orders o
         join public.order_items oi on oi.order_id = o.id
        where o.shop_id = p_shop_id
          and o.status not in ('draft', 'cancelled')
          and o.submitted_at >= v_start and o.submitted_at < v_end)
    ) || E'\r\n';
  end if;
  raise exception 'GH_INVALID_EXPORT';
end;
$$;
revoke all on function private.month_csv(uuid, text, date) from public, anon, authenticated;

create table private.export_tickets (
  token text primary key,
  shop_id uuid not null references public.shops (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('sales', 'orders')),
  month date not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '5 minutes',
  used_at timestamptz
);
create index export_tickets_user_idx on private.export_tickets (user_id);
create index export_tickets_shop_idx on private.export_tickets (shop_id);
alter table private.export_tickets enable row level security;
revoke all on table private.export_tickets from public, anon, authenticated;

-- Ticket d'export : le fichier est remis par la fonction serveur `export-csv`, qui ouvre le lien
-- dans le navigateur (téléchargement sur le site, partage ou « Enregistrer » sur iPhone).
create function public.create_export_ticket(p_shop_id uuid, p_kind text, p_month date)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_month date := date_trunc('month', p_month)::date;
  v_token text;
begin
  if v_user is null
     or not (private.has_shop_permission(p_shop_id, 'activity.read') or private.is_platform_staff()) then
    raise exception 'GH_FORBIDDEN' using errcode = '42501';
  end if;
  if p_kind not in ('sales', 'orders') or v_month is null
     or v_month < date '2026-01-01'
     or v_month > date_trunc('month', now() at time zone 'Europe/Paris')::date then
    raise exception 'GH_INVALID_EXPORT';
  end if;
  delete from private.export_tickets where expires_at < now() - interval '1 day';
  if (select count(*) from private.export_tickets
       where user_id = v_user and created_at > now() - interval '1 hour') >= 30 then
    raise exception 'GH_TOO_MANY_EXPORTS';
  end if;
  v_token := private.generate_token() || private.generate_token();
  insert into private.export_tickets (token, shop_id, user_id, kind, month)
  values (v_token, p_shop_id, v_user, p_kind, v_month);
  return jsonb_build_object(
    'token', v_token,
    'filename', format('glasshub-%s-%s.csv',
      case p_kind when 'sales' then 'ventes' else 'commandes' end, to_char(v_month, 'YYYY-MM'))
  );
end;
$$;
revoke all on function public.create_export_ticket(uuid, text, date) from public, anon;
grant execute on function public.create_export_ticket(uuid, text, date) to authenticated;

-- Échange du ticket (une seule fois, avant expiration) : réservé à la fonction serveur
-- `export-csv` (clé secrète du serveur) ; ni les visiteurs ni les comptes connectés ne peuvent
-- l'appeler.
create function public.redeem_export_ticket(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ticket private.export_tickets;
begin
  update private.export_tickets
     set used_at = now()
   where token = p_token and used_at is null and expires_at > now()
  returning * into v_ticket;
  if v_ticket.token is null then
    return null;
  end if;
  return jsonb_build_object(
    'filename', format('glasshub-%s-%s.csv',
      case v_ticket.kind when 'sales' then 'ventes' else 'commandes' end,
      to_char(v_ticket.month, 'YYYY-MM')),
    'csv', private.month_csv(v_ticket.shop_id, v_ticket.kind, v_ticket.month)
  );
end;
$$;
revoke all on function public.redeem_export_ticket(text) from public, anon, authenticated;
grant execute on function public.redeem_export_ticket(text) to service_role;

-- ─── 4. Pilotage SNOWOLF ───────────────────────────────────────────────────
-- Préparation des commandes envoyées ou confirmées : un carton par commande, et le total à sortir
-- du stock par référence.
create function public.admin_picking_list()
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
  return (
    with open_orders as (
      select o.*
      from public.orders o
      where o.status in ('submitted', 'confirmed')
    ), lines as (
      select oi.order_id, oi.product_id, oi.quantity, p.code, p.supplier_ref_label,
             p.supplier_main_model as main_model,
             (select min(s.slot_number) from public.display_layout_slots s
               join public.displays d on d.layout_id = s.layout_id
              where d.id = o.display_id and s.product_id = oi.product_id) as slot_number
      from open_orders o
      join public.order_items oi on oi.order_id = o.id
      join public.products p on p.id = oi.product_id
    )
    select jsonb_build_object(
      'orders', coalesce((
        select jsonb_agg(jsonb_build_object(
          'order_id', o.id,
          'reference', o.reference,
          'status', o.status,
          'submitted_at', o.submitted_at,
          'notes', o.notes,
          'shop_name', sh.name,
          'city', sh.city,
          'display_code', d.code,
          'units', (select coalesce(sum(l.quantity), 0) from lines l where l.order_id = o.id),
          'items', coalesce((
            select jsonb_agg(jsonb_build_object(
              'product_id', l.product_id, 'code', l.code, 'supplier_ref_label', l.supplier_ref_label,
              'main_model', l.main_model, 'slot_number', l.slot_number, 'quantity', l.quantity
            ) order by l.slot_number nulls last, l.code)
            from lines l where l.order_id = o.id
          ), '[]'::jsonb)
        ) order by o.submitted_at, o.reference)
        from open_orders o
        join public.shops sh on sh.id = o.shop_id
        join public.displays d on d.id = o.display_id
      ), '[]'::jsonb),
      'totals', coalesce((
        select jsonb_agg(t order by t.quantity desc, t.code)
        from (
          select l.product_id, max(l.code) as code, max(l.supplier_ref_label) as supplier_ref_label,
                 max(l.main_model) as main_model, sum(l.quantity)::integer as quantity,
                 count(distinct l.order_id)::integer as orders
          from lines l
          group by l.product_id
        ) t
      ), '[]'::jsonb)
    )
  );
end;
$$;
revoke all on function public.admin_picking_list() from public, anon;
grant execute on function public.admin_picking_list() to authenticated;

-- Présentoirs à réassortir en priorité : cases vides, cases sous le seuil et quantité à
-- recommander (même calcul que le bouton de la boutique), hors boutique de démonstration.
create function public.admin_restock_priorities()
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
  return coalesce((
    select jsonb_agg(to_jsonb(x) order by x.empty desc, x.to_order_units desc, x.code)
    from (
      select
        d.id as display_id,
        d.code,
        sh.id as shop_id,
        sh.name as shop_name,
        sh.city,
        (select count(*) from public.stock_levels sl
          where sl.display_id = d.id and sl.quantity <= 0)::integer as empty,
        (select count(*) from public.stock_levels sl
          where sl.display_id = d.id and sl.quantity > 0 and sl.quantity <= sl.alert_threshold)::integer as low,
        plan.refs as to_order_refs,
        plan.units as to_order_units,
        exists (select 1 from public.orders o
                 where o.display_id = d.id and o.status in ('submitted', 'confirmed', 'shipped')) as open_order,
        (select max(o.submitted_at) from public.orders o where o.display_id = d.id) as last_order_at,
        (select coalesce(sum(-m.quantity_delta), 0) from public.stock_movements m
          where m.display_id = d.id and m.performed_at >= now() - interval '7 days'
            and (m.movement_type = 'sale'
                 or (m.movement_type = 'manual_in' and m.reason = 'Vente annulée')))::integer as sold_7d
      from public.displays d
      join public.shops sh on sh.id = d.shop_id and not sh.is_demo
      cross join lateral (
        select count(*)::integer as refs, coalesce(sum(r.suggested), 0)::integer as units
        from private.restock_plan(d.id) r
      ) plan
      where d.status in ('assigned', 'active')
    ) x
  ), '[]'::jsonb);
end;
$$;
revoke all on function public.admin_restock_priorities() from public, anon;
grant execute on function public.admin_restock_priorities() to authenticated;
