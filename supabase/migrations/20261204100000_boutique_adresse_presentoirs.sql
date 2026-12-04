-- ═══════════════════════════════════════════════════════════════════════════
-- Reconnaissance de la boutique : nom, adresse, nombre de présentoirs (en plus de la ville et du
-- code), pour que le réparateur confirme qu'il s'agit bien de sa boutique avant l'activation.
-- Création d'une boutique par SNOWOLF : adresse et code postal facultatifs.
-- Aucune donnée existante n'est modifiée : deux fonctions remplacées.
-- ═══════════════════════════════════════════════════════════════════════════

-- Toujours rien d'autre que des informations « de vitrine » : ni identifiant interne, ni équipe,
-- ni stock. Rien pour un code inconnu ou une boutique suspendue.
create or replace function public.find_shop(p_code text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'name', s.name,
    'address', s.address_line1,
    'postal_code', s.postal_code,
    'city', s.city,
    'shop_code', s.shop_code,
    'display_count', (
      select count(*)::int from public.displays d
      where d.shop_id = s.id and d.status in ('assigned', 'active')
    )
  )
  from public.shops s
  where s.shop_code = private.normalize_shop_code(p_code)
    and s.status <> 'suspended';
$$;

-- Même fonction qu'avant, avec l'adresse et le code postal (facultatifs). L'ancienne signature est
-- retirée pour éviter toute ambiguïté d'appel.
drop function public.admin_create_shop_account(text, text, text);
create function public.admin_create_shop_account(
  p_shop_name text,
  p_owner_name text,
  p_city text default null,
  p_address text default null,
  p_postal_code text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_shop_id uuid;
  v_shop_code text;
  v_account jsonb;
begin
  if not private.is_platform_admin() then
    raise exception 'GH_FORBIDDEN' using errcode = '42501';
  end if;
  if char_length(trim(coalesce(p_shop_name, ''))) not between 2 and 120
     or char_length(trim(coalesce(p_owner_name, ''))) not between 2 and 80
     or char_length(trim(coalesce(p_address, ''))) > 160
     or char_length(trim(coalesce(p_postal_code, ''))) > 12
     or char_length(trim(coalesce(p_city, ''))) > 80 then
    raise exception 'GH_INVALID_INPUT';
  end if;
  insert into public.shops (name, address_line1, postal_code, city, status, created_by)
  values (trim(p_shop_name), nullif(trim(p_address), ''), nullif(trim(p_postal_code), ''),
    nullif(trim(p_city), ''), 'active', (select auth.uid()))
  returning id, shop_code into v_shop_id, v_shop_code;
  v_account := private.create_login_account(p_owner_name);
  insert into public.shop_members (shop_id, user_id, role, is_owner, invited_by, joined_at)
  values (v_shop_id, (v_account ->> 'user_id')::uuid, 'admin', true, (select auth.uid()), now());
  perform private.log_audit(v_shop_id, 'shop.created', 'shop', v_shop_id::text,
    jsonb_build_object('login_id', v_account ->> 'login_id'));
  return jsonb_build_object('shop_id', v_shop_id, 'shop_code', v_shop_code,
    'login_id', v_account ->> 'login_id',
    'code', v_account ->> 'code', 'expires_at', v_account ->> 'expires_at');
end;
$$;

-- ═══ Droits ═════════════════════════════════════════════════════════════════
revoke all on function public.find_shop(text) from public;
grant execute on function public.find_shop(text) to anon, authenticated;
revoke all on function public.admin_create_shop_account(text, text, text, text, text) from public, anon;
grant execute on function public.admin_create_shop_account(text, text, text, text, text) to authenticated;
