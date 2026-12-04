-- ═════════════════════════════════════════════════════════════════════════
-- Ouverture d'une boutique : le présentoir est livré plein.
-- À la première connexion du RESPONSABLE (propriétaire), tant que la boutique n'a encore aucune
-- activité de stock (vente, entrée, sortie, ajustement, réception), chaque case de ses présentoirs
-- en service est complétée jusqu'à 10 vitres (capacité d'une case, CASE_CAPACITY côté app).
-- Chaque complément est un mouvement tracé (« initial » si le présentoir n'avait encore rien,
-- sinon « adjustment »), au nom du responsable, et l'opération est journalisée.
-- Un salarié invité ne déclenche rien ; une boutique qui a déjà vendu n'est jamais modifiée.
-- ═════════════════════════════════════════════════════════════════════════

create or replace function public.complete_first_login(p_email text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_login public.account_logins;
  v_email text := lower(trim(p_email));
  v_current_hash text;
  v_shop uuid;
  v_display uuid;
  v_type public.stock_movement_type;
  v_level record;
  v_count integer;
begin
  select * into v_login from public.account_logins where user_id = (select auth.uid()) for update;
  if not found or not v_login.must_change_password then
    raise exception 'GH_NOT_REQUIRED';
  end if;
  if v_login.temp_expires_at < now() then
    raise exception 'GH_CODE_EXPIRED';
  end if;
  if v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' or char_length(v_email) > 254
     or v_email like '%@id.glasshub.invalid' then
    raise exception 'GH_INVALID_EMAIL';
  end if;
  select encrypted_password into v_current_hash from auth.users where id = (select auth.uid());
  if v_current_hash is not distinct from v_login.temp_password_hash then
    raise exception 'GH_PASSWORD_NOT_CHANGED';
  end if;
  update public.profiles set email = v_email where id = (select auth.uid());
  update public.account_logins
  set must_change_password = false, temp_password_hash = null, temp_expires_at = null
  where user_id = (select auth.uid());
  perform private.log_audit(null, 'account.activated', 'account', (select auth.uid())::text, '{}'::jsonb);

  -- ─── Ouverture : présentoirs complétés à 10 vitres par case ─────────────
  for v_shop in
    select m.shop_id from public.shop_members m
    where m.user_id = (select auth.uid()) and m.is_owner and m.status = 'active'
  loop
    -- Verrou de la boutique : aucune vente concurrente ne s'intercale pendant le complément.
    perform 1 from public.shops where id = v_shop for update;
    continue when exists (
      select 1 from public.stock_movements where shop_id = v_shop and movement_type <> 'initial'
    );
    v_count := 0;
    for v_display in
      select d.id from public.displays d
      where d.shop_id = v_shop and d.status in ('assigned', 'active')
      order by d.code
    loop
      v_type := case
        when exists (select 1 from public.stock_movements where display_id = v_display and shop_id = v_shop)
          then 'adjustment'::public.stock_movement_type
        else 'initial'::public.stock_movement_type
      end;
      for v_level in
        select sl.product_id, sl.quantity from public.stock_levels sl
        where sl.display_id = v_display and sl.shop_id = v_shop and sl.quantity < 10
        order by sl.product_id
      loop
        perform private.apply_stock_movement(
          v_display, v_level.product_id, v_type, 10 - v_level.quantity,
          'Présentoir rempli à l’ouverture de la boutique', null, null
        );
        v_count := v_count + 1;
      end loop;
    end loop;
    if v_count > 0 then
      perform private.log_audit(v_shop, 'stock.opening_filled', 'shop', v_shop::text,
        jsonb_build_object('cases', v_count));
    end if;
  end loop;
end;
$$;
