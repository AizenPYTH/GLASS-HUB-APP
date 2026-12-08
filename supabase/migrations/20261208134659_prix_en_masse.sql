-- ═════════════════════════════════════════════════════════════════════════
-- Prix de vente : modification rapide de tous les prix de la boutique.
--
--   set_shop_prices_bulk(boutique, mode, centimes) :
--     - 'all'     : même prix pour toutes les vitres du catalogue (prix actuels remplacés) ;
--     - 'missing' : même prix, seulement pour les vitres qui n'ont pas encore de prix ;
--     - 'adjust'  : ajoute (ou retire, si négatif) un montant à tous les prix déjà fixés,
--                   sans descendre sous 0 € ni dépasser 1 000 €.
--   Références annulées par le fournisseur exclues. Renvoie le nombre de prix modifiés.
--   Même droit que pour un prix seul (price.manage : propriétaire / administrateur), une
--   entrée dans le journal d'activité par opération. Aucune donnée catalogue modifiée.
-- ═════════════════════════════════════════════════════════════════════════

create function public.set_shop_prices_bulk(p_shop_id uuid, p_mode text, p_cents integer)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  if not private.has_shop_permission(p_shop_id, 'price.manage') then
    raise exception 'GH_FORBIDDEN' using errcode = '42501';
  end if;
  if p_mode is null or p_mode not in ('all', 'missing', 'adjust') or p_cents is null then
    raise exception 'GH_INVALID_PRICE';
  end if;

  if p_mode = 'adjust' then
    if p_cents = 0 or p_cents not between -100000 and 100000 then
      raise exception 'GH_INVALID_PRICE';
    end if;
    update public.shop_prices sp
    set price_cents = least(100000, greatest(0, sp.price_cents + p_cents)),
        updated_at = now(),
        updated_by = (select auth.uid())
    from public.products p
    where sp.shop_id = p_shop_id
      and p.id = sp.product_id
      and p.status <> 'cancelled'
      and sp.price_cents <> least(100000, greatest(0, sp.price_cents + p_cents));
    get diagnostics v_count = row_count;
  else
    if p_cents not between 0 and 100000 then
      raise exception 'GH_INVALID_PRICE';
    end if;
    insert into public.shop_prices (shop_id, product_id, price_cents, updated_by)
    select p_shop_id, p.id, p_cents, (select auth.uid())
    from public.products p
    where p.status <> 'cancelled'
    on conflict (shop_id, product_id) do update
      set price_cents = excluded.price_cents, updated_at = now(), updated_by = excluded.updated_by
      where p_mode = 'all' and public.shop_prices.price_cents <> excluded.price_cents;
    get diagnostics v_count = row_count;
  end if;

  perform private.log_audit(p_shop_id, 'shop.prices_bulk_updated', 'shop', p_shop_id::text,
    jsonb_build_object('mode', p_mode, 'cents', p_cents, 'count', v_count));
  return v_count;
end;
$$;

revoke all on function public.set_shop_prices_bulk(uuid, text, integer) from public, anon;
grant execute on function public.set_shop_prices_bulk(uuid, text, integer) to authenticated;
