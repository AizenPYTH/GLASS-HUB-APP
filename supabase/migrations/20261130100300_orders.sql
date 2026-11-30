-- ═════════════════════════════════════════════════════════════════════════
-- GlassHub — Migration 4 : commandes de réapprovisionnement
--   Règles métier validées :
--   • SNOWOLF centralise et traite les commandes.
--   • Les prix sont figés au moment de l'envoi de la commande.
--   • Le stock augmente UNIQUEMENT à la réception confirmée par la boutique.
--   • Le paiement en ligne n'est pas géré à ce stade (décision ultérieure).
-- ═════════════════════════════════════════════════════════════════════════

create type public.order_status as enum
  ('draft', 'submitted', 'confirmed', 'shipped', 'received', 'cancelled');
comment on type public.order_status is
  'draft = panier ; submitted = envoyée à SNOWOLF ; confirmed ; shipped = expédiée ; received = reçue (stock incrémenté) ; cancelled.';

create sequence public.order_reference_seq;

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  reference text unique,
  shop_id uuid not null references public.shops (id) on delete restrict,
  display_id uuid not null references public.displays (id) on delete restrict,
  status public.order_status not null default 'draft',
  notes text check (char_length(notes) <= 1000),
  currency char(3) not null default 'EUR',
  total_cents integer check (total_cents >= 0),
  has_unpriced_items boolean not null default false,
  created_by uuid references auth.users (id) on delete set null,
  submitted_by uuid references auth.users (id) on delete set null,
  submitted_at timestamptz,
  confirmed_at timestamptz,
  shipped_at timestamptz,
  received_at timestamptz,
  received_by uuid references auth.users (id) on delete set null,
  cancelled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index orders_one_draft_per_display on public.orders (display_id) where status = 'draft';
create index orders_shop_idx on public.orders (shop_id, created_at desc);
create index orders_status_idx on public.orders (status);
create trigger orders_updated_at before update on public.orders
  for each row execute function private.set_updated_at();

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete restrict,
  quantity integer not null check (quantity between 1 and 999),
  unit_price_cents integer check (unit_price_cents >= 0),
  quantity_received integer check (quantity_received between 0 and 999),
  unique (order_id, product_id)
);

create table public.order_events (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.orders (id) on delete cascade,
  from_status public.order_status,
  to_status public.order_status not null,
  actor_id uuid references auth.users (id) on delete set null,
  note text check (char_length(note) <= 500),
  created_at timestamptz not null default now()
);
create index order_events_order_idx on public.order_events (order_id, created_at);

alter table public.stock_movements
  add constraint stock_movements_order_fk foreign key (order_id) references public.orders (id) on delete restrict;

create function private.log_order_event(
  p_order_id uuid,
  p_from public.order_status,
  p_to public.order_status,
  p_note text default null
)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.order_events (order_id, from_status, to_status, actor_id, note)
  values (p_order_id, p_from, p_to, (select auth.uid()), nullif(trim(p_note), ''));
$$;

revoke all on all functions in schema private from public;
grant execute on all functions in schema private to authenticated, service_role;

-- ─── Panier ──────────────────────────────────────────────────────────────
-- Ajoute, modifie (quantité > 0) ou retire (quantité = 0) une référence du panier du présentoir.
create function public.set_cart_item(
  p_display_id uuid,
  p_product_id uuid,
  p_quantity integer
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_shop_id uuid;
  v_order_id uuid;
begin
  if p_quantity is null or p_quantity not between 0 and 999 then
    raise exception 'GH_INVALID_QUANTITY';
  end if;
  v_shop_id := private.display_shop(p_display_id);
  if v_shop_id is null then
    raise exception 'GH_DISPLAY_NOT_FOUND';
  end if;
  if not private.has_shop_permission(v_shop_id, 'order.manage') then
    raise exception 'GH_FORBIDDEN' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.products p
    join public.display_layout_slots s on s.product_id = p.id
    join public.displays d on d.layout_id = s.layout_id
    where p.id = p_product_id and p.status = 'active' and d.id = p_display_id
  ) then
    raise exception 'GH_PRODUCT_NOT_IN_DISPLAY';
  end if;

  select id into v_order_id from public.orders
  where display_id = p_display_id and status = 'draft'
  for update;

  if v_order_id is null then
    if p_quantity = 0 then
      return null;
    end if;
    insert into public.orders (shop_id, display_id, created_by)
    values (v_shop_id, p_display_id, (select auth.uid()))
    returning id into v_order_id;
  end if;

  if p_quantity = 0 then
    delete from public.order_items where order_id = v_order_id and product_id = p_product_id;
  else
    insert into public.order_items (order_id, product_id, quantity)
    values (v_order_id, p_product_id, p_quantity)
    on conflict (order_id, product_id) do update set quantity = excluded.quantity;
  end if;

  update public.orders set updated_at = now() where id = v_order_id;
  return v_order_id;
end;
$$;

-- Envoi de la commande à SNOWOLF (prix figés).
create function public.submit_order(p_order_id uuid, p_notes text default null)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders;
  v_reference text;
begin
  select * into v_order from public.orders where id = p_order_id for update;
  if not found or not private.has_shop_permission(v_order.shop_id, 'order.manage') then
    raise exception 'GH_ORDER_NOT_FOUND';
  end if;
  if v_order.status <> 'draft' then
    raise exception 'GH_ORDER_INVALID_STATUS';
  end if;
  if not exists (select 1 from public.order_items where order_id = p_order_id) then
    raise exception 'GH_ORDER_EMPTY';
  end if;

  update public.order_items oi
  set unit_price_cents = p.unit_price_cents
  from public.products p
  where p.id = oi.product_id and oi.order_id = p_order_id;

  v_reference := 'CMD-' || to_char(now() at time zone 'Europe/Paris', 'YYYY') || '-'
    || lpad(nextval('public.order_reference_seq')::text, 6, '0');

  update public.orders o
  set status = 'submitted',
      reference = v_reference,
      notes = nullif(trim(p_notes), ''),
      submitted_by = (select auth.uid()),
      submitted_at = now(),
      total_cents = (
        select sum(oi.quantity * oi.unit_price_cents) from public.order_items oi
        where oi.order_id = p_order_id and oi.unit_price_cents is not null
      ),
      has_unpriced_items = exists (
        select 1 from public.order_items oi
        where oi.order_id = p_order_id and oi.unit_price_cents is null
      )
  where o.id = p_order_id;

  perform private.log_order_event(p_order_id, 'draft', 'submitted', null);
  perform private.log_audit(v_order.shop_id, 'order.submitted', 'order', p_order_id::text,
    jsonb_build_object('reference', v_reference));
  return v_reference;
end;
$$;

-- Annulation par la boutique (tant que SNOWOLF n'a pas confirmé).
create function public.cancel_order(p_order_id uuid, p_note text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders;
begin
  select * into v_order from public.orders where id = p_order_id for update;
  if not found or not private.has_shop_permission(v_order.shop_id, 'order.manage') then
    raise exception 'GH_ORDER_NOT_FOUND';
  end if;
  if v_order.status not in ('draft', 'submitted')
     and not (private.is_platform_admin() and v_order.status in ('confirmed', 'shipped')) then
    raise exception 'GH_ORDER_INVALID_STATUS';
  end if;
  update public.orders set status = 'cancelled', cancelled_at = now() where id = p_order_id;
  perform private.log_order_event(p_order_id, v_order.status, 'cancelled', p_note);
  perform private.log_audit(v_order.shop_id, 'order.cancelled', 'order', p_order_id::text, '{}'::jsonb);
end;
$$;

-- Traitement par SNOWOLF : submitted → confirmed → shipped.
create function public.admin_update_order_status(
  p_order_id uuid,
  p_status public.order_status,
  p_note text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders;
begin
  if not private.is_platform_admin() then
    raise exception 'GH_FORBIDDEN' using errcode = '42501';
  end if;
  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'GH_ORDER_NOT_FOUND';
  end if;
  if not (
    (v_order.status = 'submitted' and p_status = 'confirmed')
    or (v_order.status = 'confirmed' and p_status = 'shipped')
  ) then
    raise exception 'GH_ORDER_INVALID_STATUS';
  end if;
  update public.orders
  set status = p_status,
      confirmed_at = case when p_status = 'confirmed' then now() else confirmed_at end,
      shipped_at = case when p_status = 'shipped' then now() else shipped_at end
  where id = p_order_id;
  perform private.log_order_event(p_order_id, v_order.status, p_status, p_note);
  perform private.log_audit(v_order.shop_id, 'order.' || p_status::text, 'order', p_order_id::text, '{}'::jsonb);
end;
$$;

-- Réception confirmée par la boutique : SEUL moment où le stock augmente.
--   p_received : [{ "product_id": "...", "quantity": 3 }, ...] (optionnel ;
--   par défaut, toutes les quantités commandées sont considérées reçues).
create function public.receive_order(p_order_id uuid, p_received jsonb default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders;
  v_item record;
  v_received integer;
begin
  select * into v_order from public.orders where id = p_order_id for update;
  if not found or not private.has_shop_permission(v_order.shop_id, 'order.manage') then
    raise exception 'GH_ORDER_NOT_FOUND';
  end if;
  if v_order.status not in ('confirmed', 'shipped') then
    raise exception 'GH_ORDER_INVALID_STATUS';
  end if;

  for v_item in
    select oi.id, oi.product_id, oi.quantity from public.order_items oi where oi.order_id = p_order_id
  loop
    v_received := v_item.quantity;
    if p_received is not null then
      select (e ->> 'quantity')::integer into v_received
      from jsonb_array_elements(p_received) e
      where (e ->> 'product_id')::uuid = v_item.product_id;
      v_received := coalesce(v_received, 0);
    end if;
    if v_received not between 0 and 999 then
      raise exception 'GH_INVALID_QUANTITY';
    end if;
    update public.order_items set quantity_received = v_received where id = v_item.id;
    if v_received > 0 then
      perform private.apply_stock_movement(
        v_order.display_id, v_item.product_id, 'order_receipt', v_received,
        'Réception ' || coalesce(v_order.reference, ''), p_order_id, null
      );
    end if;
  end loop;

  update public.orders
  set status = 'received', received_at = now(), received_by = (select auth.uid())
  where id = p_order_id;
  perform private.log_order_event(p_order_id, v_order.status, 'received', null);
  perform private.log_audit(v_order.shop_id, 'order.received', 'order', p_order_id::text, '{}'::jsonb);
end;
$$;

-- ─── Sécurité (RLS) ──────────────────────────────────────────────────────
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.order_events enable row level security;

revoke all on public.orders, public.order_items, public.order_events from anon, authenticated;
revoke all on sequence public.order_reference_seq from anon, authenticated;
grant select on public.orders, public.order_items, public.order_events to authenticated;

create policy orders_select on public.orders for select to authenticated
  using (
    shop_id in (select private.shops_with_permission('order.manage'))
    or (select private.is_platform_staff())
  );
create policy order_items_select on public.order_items for select to authenticated
  using (
    order_id in (
      select o.id from public.orders o
      where o.shop_id in (select private.shops_with_permission('order.manage'))
    )
    or (select private.is_platform_staff())
  );
create policy order_events_select on public.order_events for select to authenticated
  using (
    order_id in (
      select o.id from public.orders o
      where o.shop_id in (select private.shops_with_permission('order.manage'))
    )
    or (select private.is_platform_staff())
  );

revoke all on function public.set_cart_item(uuid, uuid, integer) from public, anon;
revoke all on function public.submit_order(uuid, text) from public, anon;
revoke all on function public.cancel_order(uuid, text) from public, anon;
revoke all on function public.admin_update_order_status(uuid, public.order_status, text) from public, anon;
revoke all on function public.receive_order(uuid, jsonb) from public, anon;
grant execute on function public.set_cart_item(uuid, uuid, integer) to authenticated;
grant execute on function public.submit_order(uuid, text) to authenticated;
grant execute on function public.cancel_order(uuid, text) to authenticated;
grant execute on function public.admin_update_order_status(uuid, public.order_status, text) to authenticated;
grant execute on function public.receive_order(uuid, jsonb) to authenticated;
