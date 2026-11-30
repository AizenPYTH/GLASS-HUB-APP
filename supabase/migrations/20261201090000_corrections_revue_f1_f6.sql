-- ═════════════════════════════════════════════════════════════════════════
-- GlassHub — Migration 7 : corrections F1 à F6 (revue technique du 30/11/2026)
--   F1 · Invitations : acceptation explicite obligatoire (fin de l'acceptation automatique).
--   F2 · Anti-doublon limité à son périmètre et vérifié sous verrou.
--   F3 · Présentoirs : changement de boutique contrôlé, stock toujours cohérent.
--   F4 · Réceptions : jamais au-delà de la quantité commandée ; réception partielle tracée.
--   F5 · Fonctions internes : droits d'exécution réduits au strict nécessaire.
--   F6 · Inventaire : écart calculé sous verrou (ventes simultanées).
--   Aucune règle de sécurité existante n'est assouplie.
-- ═════════════════════════════════════════════════════════════════════════

-- Les fonctions créées à partir d'ici dans le schéma privé ne sont plus exécutables par défaut.
alter default privileges in schema private revoke execute on functions from public;

-- ═══ F1 · Invitations : acceptation explicite ════════════════════════════
alter table public.shop_invitations add column declined_at timestamptz;

drop index public.shop_invitations_pending_unique;
create unique index shop_invitations_pending_unique on public.shop_invitations (shop_id, email)
  where accepted_at is null and revoked_at is null and declined_at is null;

-- L'acceptation groupée et implicite est supprimée : plus aucune fonction ne rattache
-- un utilisateur à une boutique sans qu'il ait choisi l'invitation concernée.
drop function public.accept_pending_invitations();

-- E-mail vérifié de l'utilisateur courant (null si non vérifié).
create function private.current_verified_email()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select lower(u.email) from auth.users u
  where u.id = (select auth.uid()) and u.email_confirmed_at is not null;
$$;

-- Invitations en attente adressées à l'utilisateur courant.
create function public.get_my_invitations()
returns table (
  id uuid,
  shop_id uuid,
  shop_name text,
  shop_city text,
  role public.shop_role,
  is_owner boolean,
  invited_by_name text,
  created_at timestamptz,
  expires_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select i.id, s.id, s.name, s.city, i.role, i.is_owner, p.full_name, i.created_at, i.expires_at
  from public.shop_invitations i
  join public.shops s on s.id = i.shop_id
  left join public.profiles p on p.id = i.invited_by
  where i.email = private.current_verified_email()
    and i.accepted_at is null and i.revoked_at is null and i.declined_at is null
    and i.expires_at > now()
    and s.status <> 'suspended'
    and not exists (
      select 1 from public.shop_members m where m.shop_id = i.shop_id and m.user_id = (select auth.uid())
    )
  order by i.created_at;
$$;

-- Vérifie qu'une invitation peut être traitée par l'utilisateur courant (verrouillée).
create function private.lock_my_invitation(p_invitation_id uuid)
returns public.shop_invitations
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text;
  v_inv public.shop_invitations;
begin
  if (select auth.uid()) is null then
    raise exception 'GH_NOT_AUTHENTICATED' using errcode = '42501';
  end if;
  v_email := private.current_verified_email();
  if v_email is null then
    raise exception 'GH_EMAIL_NOT_CONFIRMED' using errcode = '42501';
  end if;
  select * into v_inv from public.shop_invitations where id = p_invitation_id for update;
  -- Même réponse qu'une invitation inexistante : aucune information sur les invitations d'autrui.
  if not found or v_inv.email <> v_email then
    raise exception 'GH_INVITATION_NOT_FOUND';
  end if;
  if v_inv.accepted_at is not null or v_inv.revoked_at is not null or v_inv.declined_at is not null
     or v_inv.expires_at <= now()
     or exists (select 1 from public.shops s where s.id = v_inv.shop_id and s.status = 'suspended') then
    raise exception 'GH_INVITATION_EXPIRED';
  end if;
  return v_inv;
end;
$$;

-- Acceptation explicite d'UNE invitation par son destinataire.
create function public.accept_invitation(p_invitation_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_inv public.shop_invitations;
  v_uid uuid := (select auth.uid());
begin
  v_inv := private.lock_my_invitation(p_invitation_id);

  insert into public.shop_members (shop_id, user_id, role, is_owner, invited_by)
  values (v_inv.shop_id, v_uid, v_inv.role, v_inv.is_owner, v_inv.invited_by)
  on conflict (shop_id, user_id) do nothing;

  update public.shop_invitations set accepted_at = now(), accepted_by = v_uid where id = v_inv.id;

  if v_inv.is_owner then
    update public.shops set status = 'active', activated_at = coalesce(activated_at, now())
    where id = v_inv.shop_id and status = 'provisioned';
  end if;

  perform private.log_audit(v_inv.shop_id, 'member.joined', 'member', v_uid::text,
    jsonb_build_object('role', v_inv.role, 'is_owner', v_inv.is_owner, 'invitation_id', v_inv.id));
  return v_inv.shop_id;
end;
$$;

-- Refus explicite d'une invitation.
create function public.decline_invitation(p_invitation_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_inv public.shop_invitations;
begin
  v_inv := private.lock_my_invitation(p_invitation_id);
  update public.shop_invitations set declined_at = now() where id = v_inv.id;
  perform private.log_audit(v_inv.shop_id, 'member.invitation_declined', 'invitation', v_inv.id::text, '{}'::jsonb);
end;
$$;

-- Une invitation refusée ne peut plus être révoquée (elle est close).
create or replace function public.revoke_invitation(p_invitation_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_inv public.shop_invitations;
begin
  select * into v_inv from public.shop_invitations where id = p_invitation_id for update;
  if not found or not private.has_shop_permission(v_inv.shop_id, 'team.manage') then
    raise exception 'GH_NOT_FOUND';
  end if;
  if v_inv.is_owner and not private.is_platform_admin() then
    raise exception 'GH_FORBIDDEN' using errcode = '42501';
  end if;
  update public.shop_invitations set revoked_at = now()
  where id = p_invitation_id and accepted_at is null and revoked_at is null and declined_at is null;
  perform private.log_audit(v_inv.shop_id, 'member.invitation_revoked', 'invitation', p_invitation_id::text, '{}'::jsonb);
end;
$$;

-- ═══ F2 + F6 · Mouvements de stock : anti-doublon sous verrou et limité à son périmètre ═
-- Le contrôle d'un identifiant d'action se fait APRÈS le verrouillage de la ligne de stock :
--   • une action identique (même présentoir, même référence, même type, même auteur) renvoie
--     le résultat déjà enregistré, même si les envois sont simultanés ;
--   • un identifiant déjà utilisé dans un autre périmètre est refusé sans rien divulguer.
create or replace function private.apply_stock_movement(
  p_display_id uuid,
  p_product_id uuid,
  p_type public.stock_movement_type,
  p_delta integer,
  p_reason text,
  p_order_id uuid,
  p_client_request_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_level public.stock_levels;
  v_existing public.stock_movements;
  v_new_quantity integer;
  v_movement_id bigint;
begin
  select * into v_level
  from public.stock_levels
  where display_id = p_display_id and product_id = p_product_id
  for update;

  if not found then
    raise exception 'GH_PRODUCT_NOT_IN_DISPLAY';
  end if;

  if p_client_request_id is not null then
    select * into v_existing from public.stock_movements where client_request_id = p_client_request_id;
    if found then
      if v_existing.display_id = p_display_id
         and v_existing.product_id = p_product_id
         and v_existing.movement_type = p_type
         and v_existing.performed_by is not distinct from (select auth.uid()) then
        return jsonb_build_object('movement_id', v_existing.id, 'quantity', v_existing.quantity_after, 'duplicate', true);
      end if;
      raise exception 'GH_REQUEST_ID_CONFLICT';
    end if;
  end if;

  if p_delta = 0 then
    return jsonb_build_object('movement_id', null, 'quantity', v_level.quantity, 'duplicate', false);
  end if;

  v_new_quantity := v_level.quantity + p_delta;
  if v_new_quantity < 0 then
    raise exception 'GH_STOCK_INSUFFICIENT' using detail = v_level.quantity::text;
  end if;

  update public.stock_levels
  set quantity = v_new_quantity, updated_at = now()
  where display_id = p_display_id and product_id = p_product_id;

  insert into public.stock_movements (
    shop_id, display_id, product_id, movement_type, quantity_delta, quantity_after,
    reason, order_id, performed_by, client_request_id
  ) values (
    v_level.shop_id, p_display_id, p_product_id, p_type, p_delta, v_new_quantity,
    nullif(trim(p_reason), ''), p_order_id, (select auth.uid()), p_client_request_id
  )
  returning id into v_movement_id;

  return jsonb_build_object('movement_id', v_movement_id, 'quantity', v_new_quantity, 'duplicate', false);
end;
$$;

-- L'ancienne recherche de doublon (sans périmètre, hors verrou) est supprimée.
create or replace function public.record_sale(
  p_display_id uuid,
  p_product_id uuid,
  p_quantity integer default 1,
  p_client_request_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_shop_id uuid;
begin
  if p_quantity is null or p_quantity not between 1 and 100 then
    raise exception 'GH_INVALID_QUANTITY';
  end if;
  v_shop_id := private.display_shop(p_display_id);
  if v_shop_id is null then
    raise exception 'GH_DISPLAY_NOT_FOUND';
  end if;
  if not private.has_shop_permission(v_shop_id, 'sale.declare') then
    raise exception 'GH_FORBIDDEN' using errcode = '42501';
  end if;
  return private.apply_stock_movement(
    p_display_id, p_product_id, 'sale', -p_quantity, null, null, p_client_request_id
  );
end;
$$;

-- F6 : pour un inventaire, la quantité courante est lue SOUS VERROU avant de calculer l'écart.
create or replace function public.record_stock_movement(
  p_display_id uuid,
  p_product_id uuid,
  p_movement_type public.stock_movement_type,
  p_quantity integer,
  p_reason text default null,
  p_client_request_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_shop_id uuid;
  v_current integer;
  v_delta integer;
begin
  if p_movement_type not in ('manual_in', 'manual_out', 'adjustment') then
    raise exception 'GH_INVALID_MOVEMENT_TYPE';
  end if;
  if p_quantity is null or p_quantity < 0 or p_quantity > 10000
     or (p_movement_type <> 'adjustment' and p_quantity = 0) then
    raise exception 'GH_INVALID_QUANTITY';
  end if;
  if p_movement_type in ('manual_out', 'adjustment') and coalesce(trim(p_reason), '') = '' then
    raise exception 'GH_REASON_REQUIRED';
  end if;
  v_shop_id := private.display_shop(p_display_id);
  if v_shop_id is null then
    raise exception 'GH_DISPLAY_NOT_FOUND';
  end if;
  if not private.has_shop_permission(v_shop_id, 'stock.adjust') then
    raise exception 'GH_FORBIDDEN' using errcode = '42501';
  end if;

  if p_movement_type = 'adjustment' then
    select quantity into v_current from public.stock_levels
    where display_id = p_display_id and product_id = p_product_id
    for update;
    if not found then
      raise exception 'GH_PRODUCT_NOT_IN_DISPLAY';
    end if;
    v_delta := p_quantity - v_current;
  elsif p_movement_type = 'manual_in' then
    v_delta := p_quantity;
  else
    v_delta := -p_quantity;
  end if;

  return private.apply_stock_movement(
    p_display_id, p_product_id, p_movement_type, v_delta, p_reason, null, p_client_request_id
  );
end;
$$;

drop function private.find_duplicate_movement(uuid);

-- ═══ F3 · Présentoirs : changement de boutique contrôlé ══════════════════
-- Plus aucune écriture directe : création, attribution et libération passent par les
-- fonctions admin_* ; seul le nom reste modifiable directement (par un admin SNOWOLF).
drop policy displays_admin_insert on public.displays;
revoke insert, update on public.displays from authenticated;
grant update (name) on public.displays to authenticated;

-- Garde-fou valable pour TOUTE voie d'écriture (fonctions, SQL direct, clé serveur) :
-- un présentoir ne change de boutique que vide et sans commande en cours.
create function private.guard_display_shop_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.shop_id is distinct from old.shop_id then
    -- Verrouille les lignes de stock : une entrée concurrente doit être terminée avant le contrôle.
    perform 1 from public.stock_levels where display_id = old.id for update;
    if exists (select 1 from public.stock_levels where display_id = old.id and quantity > 0) then
      raise exception 'GH_DISPLAY_HAS_STOCK';
    end if;
    if exists (
      select 1 from public.orders
      where display_id = old.id and status in ('submitted', 'confirmed', 'shipped')
    ) then
      raise exception 'GH_DISPLAY_HAS_OPEN_ORDERS';
    end if;
  end if;
  return new;
end;
$$;
create trigger displays_guard_shop_change before update of shop_id on public.displays
  for each row execute function private.guard_display_shop_change();

-- Après un changement de boutique : paniers de l'ancienne boutique annulés, lignes de stock
-- (toutes à zéro) recréées pour la nouvelle. L'historique des mouvements est conservé.
create function private.realign_display_after_shop_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order record;
begin
  if new.shop_id is distinct from old.shop_id then
    for v_order in
      select id from public.orders where display_id = new.id and status = 'draft' for update
    loop
      update public.orders set status = 'cancelled', cancelled_at = now() where id = v_order.id;
      perform private.log_order_event(v_order.id, 'draft', 'cancelled', 'Présentoir retiré de la boutique');
    end loop;
    delete from public.stock_levels where display_id = new.id;
    if new.shop_id is not null then
      perform private.ensure_stock_rows(new.id);
    end if;
  end if;
  return null;
end;
$$;
create trigger displays_realign_after_shop_change after update of shop_id on public.displays
  for each row execute function private.realign_display_after_shop_change();

-- Une ligne de stock appartient toujours à la boutique de son présentoir.
create function private.guard_stock_level_shop()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.shop_id is distinct from (select d.shop_id from public.displays d where d.id = new.display_id) then
    raise exception 'GH_STOCK_SHOP_MISMATCH';
  end if;
  return new;
end;
$$;
create trigger stock_levels_shop_guard before insert or update of shop_id, display_id on public.stock_levels
  for each row execute function private.guard_stock_level_shop();

-- Libération d'un présentoir (retour chez SNOWOLF) : stock à zéro et aucune commande en cours.
create function public.admin_release_display(p_display_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_display public.displays;
begin
  if not private.is_platform_admin() then
    raise exception 'GH_FORBIDDEN' using errcode = '42501';
  end if;
  select * into v_display from public.displays where id = p_display_id for update;
  if not found then
    raise exception 'GH_DISPLAY_NOT_FOUND';
  end if;
  if v_display.status not in ('assigned', 'active') then
    raise exception 'GH_DISPLAY_NOT_AVAILABLE';
  end if;
  update public.displays
  set shop_id = null, status = 'in_stock', assigned_at = null, name = null
  where id = p_display_id;
  perform private.log_audit(v_display.shop_id, 'display.released', 'display', p_display_id::text,
    jsonb_build_object('code', v_display.code));
end;
$$;

-- Une commande ne peut être envoyée que pour un présentoir appartenant toujours à la boutique.
create or replace function public.submit_order(p_order_id uuid, p_notes text default null)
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
  if private.display_shop(v_order.display_id) is distinct from v_order.shop_id then
    raise exception 'GH_DISPLAY_NOT_FOUND';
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

-- ═══ F4 · Réception : jamais au-delà de la commande, réception partielle tracée ══
alter table public.orders add column has_shortage boolean not null default false;
comment on column public.orders.has_shortage is 'Vrai si au moins une référence a été reçue en quantité inférieure à la commande.';

--   p_received : null = tout a été reçu ; sinon la liste COMPLÈTE des références de la
--   commande : [{ "product_id": "…", "quantity": n }] avec 0 ≤ n ≤ quantité commandée.
create or replace function public.receive_order(p_order_id uuid, p_received jsonb default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders;
  v_item record;
  v_received integer;
  v_shortage boolean := false;
  v_items_count integer;
begin
  select * into v_order from public.orders where id = p_order_id for update;
  if not found or not private.has_shop_permission(v_order.shop_id, 'order.manage') then
    raise exception 'GH_ORDER_NOT_FOUND';
  end if;
  if v_order.status not in ('confirmed', 'shipped') then
    raise exception 'GH_ORDER_INVALID_STATUS';
  end if;
  if private.display_shop(v_order.display_id) is distinct from v_order.shop_id then
    raise exception 'GH_DISPLAY_NOT_FOUND';
  end if;

  if p_received is not null then
    -- Contrôles séparés : l'ordre d'évaluation d'un « or » SQL n'est pas garanti.
    if jsonb_typeof(p_received) is distinct from 'array' then
      raise exception 'GH_INVALID_RECEPTION';
    end if;
    select count(*) into v_items_count from public.order_items where order_id = p_order_id;
    if jsonb_array_length(p_received) <> v_items_count then
      raise exception 'GH_INVALID_RECEPTION';
    end if;
    if exists (
      select 1 from jsonb_array_elements(p_received) e
      where jsonb_typeof(e) is distinct from 'object'
    ) then
      raise exception 'GH_INVALID_RECEPTION';
    end if;
    if exists (
      select 1 from jsonb_array_elements(p_received) e
      where jsonb_typeof(e -> 'quantity') is distinct from 'number'
         or coalesce(e ->> 'quantity', '') !~ '^[0-9]{1,4}$'
         or not exists (
           select 1 from public.order_items oi
           where oi.order_id = p_order_id and oi.product_id::text = lower(coalesce(e ->> 'product_id', ''))
         )
    ) then
      raise exception 'GH_INVALID_RECEPTION';
    end if;
    if (select count(distinct lower(e ->> 'product_id')) from jsonb_array_elements(p_received) e) <> v_items_count then
      raise exception 'GH_INVALID_RECEPTION';
    end if;
  end if;

  for v_item in
    select oi.id, oi.product_id, oi.quantity from public.order_items oi
    where oi.order_id = p_order_id
    order by oi.product_id
  loop
    if p_received is null then
      v_received := v_item.quantity;
    else
      select (e ->> 'quantity')::integer into v_received
      from jsonb_array_elements(p_received) e
      where lower(e ->> 'product_id') = v_item.product_id::text;
    end if;
    if v_received > v_item.quantity then
      raise exception 'GH_RECEIVED_EXCEEDS_ORDERED'
        using detail = format('%s reçu(s) pour %s commandé(s)', v_received, v_item.quantity);
    end if;
    if v_received < v_item.quantity then
      v_shortage := true;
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
  set status = 'received', received_at = now(), received_by = (select auth.uid()), has_shortage = v_shortage
  where id = p_order_id;
  perform private.log_order_event(p_order_id, v_order.status, 'received',
    case when v_shortage then 'Réception partielle' else null end);
  perform private.log_audit(v_order.shop_id, 'order.received', 'order', p_order_id::text,
    jsonb_build_object('shortage', v_shortage));
end;
$$;

-- ═══ F5 · Droits d'exécution minimaux ════════════════════════════════════
-- Seules les fonctions utilisées par les règles RLS (évaluées avec les droits de l'appelant)
-- et par search_catalog (SECURITY INVOKER) restent exécutables par un utilisateur connecté.
-- Les fonctions publiques SECURITY DEFINER appellent les autres avec les droits du propriétaire.
revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.is_platform_staff() to authenticated;
grant execute on function private.is_platform_admin() to authenticated;
grant execute on function private.shops_with_permission(text) to authenticated;
grant execute on function private.has_catalog_access() to authenticated;
grant execute on function private.colleague_ids() to authenticated;
grant execute on function private.compact_search_key(text) to authenticated;
grant execute on all functions in schema private to service_role;

-- Fonctions publiques de cette migration : connectés uniquement, jamais les visiteurs.
revoke all on function public.get_my_invitations() from public, anon;
revoke all on function public.accept_invitation(uuid) from public, anon;
revoke all on function public.decline_invitation(uuid) from public, anon;
revoke all on function public.revoke_invitation(uuid) from public, anon;
revoke all on function public.record_sale(uuid, uuid, integer, uuid) from public, anon;
revoke all on function public.record_stock_movement(uuid, uuid, public.stock_movement_type, integer, text, uuid) from public, anon;
revoke all on function public.admin_release_display(uuid) from public, anon;
revoke all on function public.submit_order(uuid, text) from public, anon;
revoke all on function public.receive_order(uuid, jsonb) from public, anon;
grant execute on function public.get_my_invitations() to authenticated;
grant execute on function public.accept_invitation(uuid) to authenticated;
grant execute on function public.decline_invitation(uuid) to authenticated;
grant execute on function public.revoke_invitation(uuid) to authenticated;
grant execute on function public.record_sale(uuid, uuid, integer, uuid) to authenticated;
grant execute on function public.record_stock_movement(uuid, uuid, public.stock_movement_type, integer, text, uuid) to authenticated;
grant execute on function public.admin_release_display(uuid) to authenticated;
grant execute on function public.submit_order(uuid, text) to authenticated;
grant execute on function public.receive_order(uuid, jsonb) to authenticated;
