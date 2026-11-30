-- ═════════════════════════════════════════════════════════════════════════
-- GlassHub — Migration 5 : administration SNOWOLF, équipe, contexte de session
--   L'administration est intégrée à l'application mobile : chaque fonction
--   vérifie elle-même les droits (administrateur SNOWOLF ou administrateur
--   de la boutique). Masquer un écran dans l'app n'est qu'un confort.
-- ═════════════════════════════════════════════════════════════════════════

-- ─── Contexte de l'utilisateur connecté ──────────────────────────────────
create function public.get_my_context()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'user_id', (select auth.uid()),
    'profile', (
      select jsonb_build_object('email', p.email, 'full_name', p.full_name, 'phone', p.phone)
      from public.profiles p where p.id = (select auth.uid())
    ),
    'platform_role', (
      select pa.role from public.platform_admins pa
      where pa.user_id = (select auth.uid()) and pa.is_active
    ),
    'memberships', coalesce((
      select jsonb_agg(jsonb_build_object(
        'shop_id', s.id,
        'shop_name', s.name,
        'shop_status', s.status,
        'role', m.role,
        'is_owner', m.is_owner,
        'permissions', (
          select coalesce(jsonb_agg(perm), '[]'::jsonb)
          from unnest(array['catalog.read', 'stock.read', 'sale.declare', 'stock.adjust',
            'stock.thresholds', 'order.manage', 'team.manage', 'shop.manage', 'activity.read']) as perm
          where private.role_has_permission(m.role, perm)
        ),
        'displays', coalesce((
          select jsonb_agg(jsonb_build_object('id', d.id, 'code', d.code, 'name', d.name, 'status', d.status)
            order by d.code)
          from public.displays d
          where d.shop_id = s.id and d.status in ('assigned', 'active')
        ), '[]'::jsonb)
      ) order by s.name)
      from public.shop_members m
      join public.shops s on s.id = m.shop_id
      where m.user_id = (select auth.uid()) and m.status = 'active' and s.status <> 'suspended'
    ), '[]'::jsonb)
  );
$$;

-- ─── Invitations ─────────────────────────────────────────────────────────
-- Enregistre une invitation. L'envoi de l'e-mail est assuré par la fonction
-- Edge « invite-member » (clé serveur), jamais par l'application.
create function public.invite_shop_member(p_shop_id uuid, p_email text, p_role public.shop_role)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := lower(trim(p_email));
  v_id uuid;
begin
  if not private.has_shop_permission(p_shop_id, 'team.manage') then
    raise exception 'GH_FORBIDDEN' using errcode = '42501';
  end if;
  if v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    raise exception 'GH_INVALID_EMAIL';
  end if;
  if exists (
    select 1 from public.shop_members m join public.profiles p on p.id = m.user_id
    where m.shop_id = p_shop_id and p.email = v_email
  ) then
    raise exception 'GH_ALREADY_MEMBER';
  end if;
  insert into public.shop_invitations (shop_id, email, role, invited_by)
  values (p_shop_id, v_email, p_role, (select auth.uid()))
  returning id into v_id;
  perform private.log_audit(p_shop_id, 'member.invited', 'invitation', v_id::text,
    jsonb_build_object('email', v_email, 'role', p_role));
  return v_id;
exception
  when unique_violation then
    raise exception 'GH_INVITATION_PENDING';
end;
$$;

create function public.revoke_invitation(p_invitation_id uuid)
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
  where id = p_invitation_id and accepted_at is null and revoked_at is null;
  perform private.log_audit(v_inv.shop_id, 'member.invitation_revoked', 'invitation', p_invitation_id::text, '{}'::jsonb);
end;
$$;

-- Appelée par l'application après activation du compte : rattache l'utilisateur
-- aux boutiques qui l'ont invité (e-mail vérifié obligatoire).
create function public.accept_pending_invitations()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_email text;
  v_inv public.shop_invitations;
  v_count integer := 0;
begin
  if v_uid is null then
    raise exception 'GH_NOT_AUTHENTICATED' using errcode = '42501';
  end if;
  select lower(u.email) into v_email from auth.users u
  where u.id = v_uid and u.email_confirmed_at is not null;
  if v_email is null then
    return 0;
  end if;

  for v_inv in
    select * from public.shop_invitations i
    where i.email = v_email and i.accepted_at is null and i.revoked_at is null and i.expires_at > now()
    for update
  loop
    insert into public.shop_members (shop_id, user_id, role, is_owner, invited_by)
    values (v_inv.shop_id, v_uid, v_inv.role, v_inv.is_owner, v_inv.invited_by)
    on conflict (shop_id, user_id) do nothing;

    update public.shop_invitations set accepted_at = now(), accepted_by = v_uid where id = v_inv.id;

    if v_inv.is_owner then
      update public.shops set status = 'active', activated_at = coalesce(activated_at, now())
      where id = v_inv.shop_id and status = 'provisioned';
    end if;

    perform private.log_audit(v_inv.shop_id, 'member.joined', 'member', v_uid::text,
      jsonb_build_object('role', v_inv.role, 'is_owner', v_inv.is_owner));
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

-- ─── Gestion de l'équipe (Administrateur boutique) ───────────────────────
create function public.set_member_role(p_member_id uuid, p_role public.shop_role)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_member public.shop_members;
begin
  select * into v_member from public.shop_members where id = p_member_id for update;
  if not found or not private.has_shop_permission(v_member.shop_id, 'team.manage') then
    raise exception 'GH_NOT_FOUND';
  end if;
  if v_member.is_owner then
    raise exception 'GH_OWNER_PROTECTED';
  end if;
  if v_member.user_id = (select auth.uid()) then
    raise exception 'GH_CANNOT_CHANGE_SELF';
  end if;
  update public.shop_members set role = p_role where id = p_member_id;
  perform private.log_audit(v_member.shop_id, 'member.role_changed', 'member', v_member.user_id::text,
    jsonb_build_object('from', v_member.role, 'to', p_role));
end;
$$;

create function public.set_member_status(p_member_id uuid, p_status public.member_status)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_member public.shop_members;
begin
  select * into v_member from public.shop_members where id = p_member_id for update;
  if not found or not private.has_shop_permission(v_member.shop_id, 'team.manage') then
    raise exception 'GH_NOT_FOUND';
  end if;
  if v_member.is_owner then
    raise exception 'GH_OWNER_PROTECTED';
  end if;
  if v_member.user_id = (select auth.uid()) then
    raise exception 'GH_CANNOT_CHANGE_SELF';
  end if;
  update public.shop_members
  set status = p_status,
      disabled_at = case when p_status = 'disabled' then now() else null end,
      disabled_by = case when p_status = 'disabled' then (select auth.uid()) else null end
  where id = p_member_id;
  perform private.log_audit(v_member.shop_id,
    case when p_status = 'disabled' then 'member.disabled' else 'member.enabled' end,
    'member', v_member.user_id::text, '{}'::jsonb);
end;
$$;

-- ─── Administration SNOWOLF ──────────────────────────────────────────────
-- Prépare une boutique et l'invitation de son propriétaire.
create function public.admin_create_shop(
  p_name text,
  p_owner_email text,
  p_city text default null,
  p_postal_code text default null,
  p_phone text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_shop_id uuid;
  v_email text := lower(trim(p_owner_email));
begin
  if not private.is_platform_admin() then
    raise exception 'GH_FORBIDDEN' using errcode = '42501';
  end if;
  if v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    raise exception 'GH_INVALID_EMAIL';
  end if;
  insert into public.shops (name, email, city, postal_code, phone, created_by)
  values (trim(p_name), v_email, nullif(trim(p_city), ''), nullif(trim(p_postal_code), ''),
          nullif(trim(p_phone), ''), (select auth.uid()))
  returning id into v_shop_id;
  insert into public.shop_invitations (shop_id, email, role, is_owner, invited_by)
  values (v_shop_id, v_email, 'admin', true, (select auth.uid()));
  perform private.log_audit(v_shop_id, 'shop.created', 'shop', v_shop_id::text,
    jsonb_build_object('owner_email', v_email));
  return v_shop_id;
end;
$$;

-- Crée un présentoir (code GH-xxx automatique si non fourni) et son jeton QR.
create function public.admin_create_display(p_code text default null, p_layout_code text default 'GH76-V1')
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_layout_id uuid;
  v_code text := upper(trim(p_code));
  v_display public.displays;
begin
  if not private.is_platform_admin() then
    raise exception 'GH_FORBIDDEN' using errcode = '42501';
  end if;
  select id into v_layout_id from public.display_layouts where code = p_layout_code;
  if v_layout_id is null then
    raise exception 'GH_LAYOUT_NOT_FOUND';
  end if;
  if v_code is null or v_code = '' then
    select 'GH-' || lpad((coalesce(max(substring(code from 4)::integer), 0) + 1)::text, 3, '0')
    into v_code from public.displays;
  end if;
  insert into public.displays (code, layout_id) values (v_code, v_layout_id)
  returning * into v_display;
  perform private.log_audit(null, 'display.created', 'display', v_display.id::text,
    jsonb_build_object('code', v_display.code));
  return jsonb_build_object('id', v_display.id, 'code', v_display.code, 'qr_token', v_display.qr_token);
end;
$$;

-- Attribue un présentoir à une boutique et initialise son stock (quantités à 0).
create function public.admin_assign_display(p_display_id uuid, p_shop_id uuid, p_name text default null)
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
  if v_display.status <> 'in_stock' then
    raise exception 'GH_DISPLAY_NOT_AVAILABLE';
  end if;
  if not exists (select 1 from public.shops where id = p_shop_id) then
    raise exception 'GH_SHOP_NOT_FOUND';
  end if;
  update public.displays
  set shop_id = p_shop_id, status = 'assigned', assigned_at = now(),
      name = coalesce(nullif(trim(p_name), ''), name)
  where id = p_display_id;
  perform private.ensure_stock_rows(p_display_id);
  perform private.log_audit(p_shop_id, 'display.assigned', 'display', p_display_id::text,
    jsonb_build_object('code', v_display.code));
end;
$$;

-- Tableau de bord SNOWOLF.
create function public.admin_get_overview()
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
    'shops_total', (select count(*) from public.shops),
    'shops_active', (select count(*) from public.shops where status = 'active'),
    'shops_pending', (select count(*) from public.shops where status = 'provisioned'),
    'displays_total', (select count(*) from public.displays where status <> 'retired'),
    'displays_available', (select count(*) from public.displays where status = 'in_stock'),
    'orders_to_process', (select count(*) from public.orders where status in ('submitted', 'confirmed')),
    'catalog_products', (select count(*) from public.products where status = 'active'),
    'catalog_models', (select count(*) from public.device_models),
    'catalog_flagged', (select count(*) from public.compatibilities where status = 'flagged'),
    'catalog_issues_open', (select count(*) from public.catalog_issues where status = 'open')
  );
end;
$$;

-- ─── Droits d'exécution ──────────────────────────────────────────────────
revoke all on function public.get_my_context() from public, anon;
revoke all on function public.invite_shop_member(uuid, text, public.shop_role) from public, anon;
revoke all on function public.revoke_invitation(uuid) from public, anon;
revoke all on function public.accept_pending_invitations() from public, anon;
revoke all on function public.set_member_role(uuid, public.shop_role) from public, anon;
revoke all on function public.set_member_status(uuid, public.member_status) from public, anon;
revoke all on function public.admin_create_shop(text, text, text, text, text) from public, anon;
revoke all on function public.admin_create_display(text, text) from public, anon;
revoke all on function public.admin_assign_display(uuid, uuid, text) from public, anon;
revoke all on function public.admin_get_overview() from public, anon;

grant execute on function public.get_my_context() to authenticated;
grant execute on function public.invite_shop_member(uuid, text, public.shop_role) to authenticated;
grant execute on function public.revoke_invitation(uuid) to authenticated;
grant execute on function public.accept_pending_invitations() to authenticated;
grant execute on function public.set_member_role(uuid, public.shop_role) to authenticated;
grant execute on function public.set_member_status(uuid, public.member_status) to authenticated;
grant execute on function public.admin_create_shop(text, text, text, text, text) to authenticated;
grant execute on function public.admin_create_display(text, text) to authenticated;
grant execute on function public.admin_assign_display(uuid, uuid, text) to authenticated;
grant execute on function public.admin_get_overview() to authenticated;
