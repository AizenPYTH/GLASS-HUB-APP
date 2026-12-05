-- ═══════════════════════════════════════════════════════════════════════════
-- Modèle du téléphone du client par QR code (ADR 0020).
--
-- Le vendeur affiche un QR code à usage unique ; le client le scanne avec l'appareil photo de
-- son téléphone. Une page web (sans application) détecte le modèle et l'envoie ici ; l'écran du
-- vendeur l'affiche aussitôt.
--
--   • create_model_lookup(shop)  : membre actif de la boutique → jeton aléatoire, valable 15 min ;
--   • submit_model_lookup(jeton) : appelable SANS compte (page web du client), uniquement avec le
--     jeton : aucune autre donnée n'est lisible ni modifiable, rien n'est renvoyé sur la boutique ;
--   • lecture : membres de la boutique uniquement (RLS).
-- Les demandes de plus d'un jour sont effacées : elles ne contiennent qu'un nom de modèle.
-- ═══════════════════════════════════════════════════════════════════════════

create table public.model_lookups (
  id uuid primary key default gen_random_uuid(),
  token text not null unique default private.generate_token(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '15 minutes',
  detected_at timestamptz,
  confirmed_at timestamptz,
  submit_count integer not null default 0,
  platform text check (platform in ('ios', 'android', 'other')),
  brand text check (char_length(brand) <= 40),
  model_code text check (char_length(model_code) <= 60),
  model_name text check (char_length(model_name) <= 80),
  candidates text[] check (cardinality(candidates) <= 8),
  search_query text check (char_length(search_query) <= 80)
);
comment on table public.model_lookups is
  'Demandes « quel est le modèle du client ? » : jeton à usage unique affiché en QR, résultat envoyé par la page web du client.';
create index model_lookups_shop_idx on public.model_lookups (shop_id, created_at desc);
create index model_lookups_creator_idx on public.model_lookups (created_by, created_at desc);

alter table public.model_lookups enable row level security;
revoke all on public.model_lookups from anon, authenticated;
grant select on public.model_lookups to authenticated;

create policy model_lookups_select_members on public.model_lookups
  for select to authenticated
  using (shop_id in (select private.shops_with_permission('catalog.read')) or private.is_platform_admin());

-- Texte reçu de la page du client : sans caractères de contrôle, espaces resserrés, tronqué.
create function private.clean_lookup_text(p_value text, p_max integer)
returns text
language sql
immutable
set search_path = ''
as $$
  select nullif(left(btrim(regexp_replace(regexp_replace(coalesce(p_value, ''), '[[:cntrl:]]', '', 'g'), '\s+', ' ', 'g')), p_max), '');
$$;

-- ─── Vendeur : nouveau QR ─────────────────────────────────────────────────
create function public.create_model_lookup(p_shop_id uuid)
returns table (id uuid, token text, expires_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_user uuid := (select auth.uid());
begin
  if v_user is null or not private.has_shop_permission(p_shop_id, 'catalog.read') then
    raise exception 'GH_FORBIDDEN' using errcode = '42501';
  end if;
  if (select count(*) from public.model_lookups l
      where l.created_by = v_user and l.created_at > now() - interval '10 minutes') >= 30 then
    raise exception 'GH_TOO_MANY_ATTEMPTS';
  end if;
  delete from public.model_lookups l where l.created_at < now() - interval '1 day';
  return query
    insert into public.model_lookups as l (shop_id, created_by)
    values (p_shop_id, v_user)
    returning l.id, l.token, l.expires_at;
end;
$$;

-- ─── Page web du client : envoi du modèle détecté ─────────────────────────
-- p_confirmed = true : modèle choisi ou saisi par le client (définitif, plus aucun envoi).
create function public.submit_model_lookup(
  p_token text,
  p_platform text,
  p_brand text default null,
  p_model_code text default null,
  p_model_name text default null,
  p_candidates text[] default null,
  p_search_query text default null,
  p_confirmed boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_lookup public.model_lookups;
  v_name text := private.clean_lookup_text(p_model_name, 80);
  v_candidates text[];
begin
  select * into v_lookup from public.model_lookups l
  where l.token = left(coalesce(p_token, ''), 64)
  for update;
  -- Même réponse pour un jeton inconnu ou expiré : rien ne permet de deviner les jetons valides.
  if not found or v_lookup.expires_at < now() then
    raise exception 'GH_LOOKUP_EXPIRED';
  end if;
  if v_lookup.confirmed_at is not null then
    raise exception 'GH_LOOKUP_DONE';
  end if;
  if v_lookup.submit_count >= 10 then
    raise exception 'GH_TOO_MANY_ATTEMPTS';
  end if;
  if coalesce(p_confirmed, false) and v_name is null then
    raise exception 'GH_INVALID_INPUT';
  end if;

  select array_agg(c) into v_candidates
  from (
    select private.clean_lookup_text(x, 80) as c
    from unnest(coalesce(p_candidates, '{}'::text[])) with ordinality as t(x, n)
    order by n
    limit 8
  ) s
  where c is not null;

  update public.model_lookups l set
    platform = case when p_platform in ('ios', 'android', 'other') then p_platform else 'other' end,
    brand = private.clean_lookup_text(p_brand, 40),
    model_code = private.clean_lookup_text(p_model_code, 60),
    model_name = v_name,
    candidates = v_candidates,
    search_query = coalesce(private.clean_lookup_text(p_search_query, 80), v_name),
    detected_at = coalesce(l.detected_at, now()),
    confirmed_at = case when coalesce(p_confirmed, false) then now() end,
    submit_count = l.submit_count + 1
  where l.id = v_lookup.id;

  return jsonb_build_object('ok', true, 'confirmed', coalesce(p_confirmed, false));
end;
$$;

-- ═══ Droits ═════════════════════════════════════════════════════════════════
revoke all on function public.create_model_lookup(uuid) from public, anon;
revoke all on function public.submit_model_lookup(text, text, text, text, text, text[], text, boolean) from public;
revoke all on function private.clean_lookup_text(text, integer) from public, anon, authenticated;
grant execute on function public.create_model_lookup(uuid) to authenticated;
grant execute on function public.submit_model_lookup(text, text, text, text, text, text[], text, boolean) to anon, authenticated;
