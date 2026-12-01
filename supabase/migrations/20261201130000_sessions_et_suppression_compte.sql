-- ═════════════════════════════════════════════════════════════════════════
-- Consolidation avant le premier essai sur iPhone
--   1. Révocation EFFECTIVE des sessions côté serveur : un jeton d'accès dont la session a été
--      fermée (déconnexion de tous les appareils, suppression du compte) est refusé immédiatement,
--      sans attendre son expiration.
--   2. Historique immuable compatible avec la suppression d'un compte : seule l'anonymisation de
--      l'auteur est permise ; les quantités et les actions tracées restent intactes.
--   3. Suppression effective du compte d'authentification par SNOWOLF, tracée, en deux temps
--      (anonymisation puis suppression), après confirmation explicite.
-- ═════════════════════════════════════════════════════════════════════════

-- ═══ 1. Révocation effective des sessions ═════════════════════════════════
-- L'API (PostgREST) ne vérifie que la signature du jeton. Cette fonction, exécutée avant CHAQUE
-- requête (lecture, écriture, fonction), vérifie en plus que la session du jeton existe encore.
-- Schéma dédié, non exposé par l'API et distinct de « private » (droits F5 inchangés).
create schema guard;
revoke all on schema guard from public;
grant usage on schema guard to anon, authenticated, service_role;

create function guard.check_request()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_claims jsonb := nullif(current_setting('request.jwt.claims', true), '')::jsonb;
  v_session text := v_claims ->> 'session_id';
begin
  -- Visiteur anonyme ou clé serveur : pas de session utilisateur (les règles RLS s'appliquent).
  if v_session is null then
    return;
  end if;
  if not exists (
    select 1 from auth.sessions s
    where s.id = v_session::uuid
      and (s.not_after is null or s.not_after > now())
  ) then
    -- « PT401 » : PostgREST répond HTTP 401 ; l'application déconnecte alors l'appareil.
    raise sqlstate 'PT401' using
      message = 'GH_SESSION_REVOKED',
      detail = 'Session fermée (déconnexion de tous les appareils ou suppression du compte).';
  end if;
end;
$$;
comment on function guard.check_request() is
  'Pré-requête PostgREST : refuse tout jeton dont la session a été révoquée côté serveur.';

revoke all on function guard.check_request() from public;
grant execute on function guard.check_request() to anon, authenticated, service_role;

alter role authenticator set pgrst.db_pre_request = 'guard.check_request';
notify pgrst, 'reload config';

-- ═══ 2. Historique immuable : seule l'anonymisation est permise ══════════
-- Avant : toute modification était refusée, ce qui rendait impossible la suppression d'un compte
-- ayant déjà vendu ou agi (la mise à NULL de l'auteur est une modification).
create function private.guard_stock_movement_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE'
     and old.performed_by is not null
     and new.performed_by is null
     and (to_jsonb(new) - 'performed_by') = (to_jsonb(old) - 'performed_by') then
    return new; -- anonymisation de l'auteur (suppression de son compte) ; rien d'autre ne change
  end if;
  raise exception 'GH_IMMUTABLE_RECORD' using hint = 'Corriger par un nouveau mouvement.';
end;
$$;

create function private.guard_audit_log_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE'
     and (to_jsonb(new) - 'actor_id' - 'details') = (to_jsonb(old) - 'actor_id' - 'details')
     and (new.actor_id is null or new.actor_id = old.actor_id)
     and (new.details = old.details or new.details = (old.details - array['email', 'owner_email'])) then
    return new; -- anonymisation : auteur et adresses e-mail retirés, action et date conservées
  end if;
  raise exception 'GH_IMMUTABLE_RECORD';
end;
$$;

drop trigger stock_movements_immutable on public.stock_movements;
create trigger stock_movements_immutable before update or delete on public.stock_movements
  for each row execute function private.guard_stock_movement_change();
drop trigger audit_log_immutable on public.audit_log;
create trigger audit_log_immutable before update or delete on public.audit_log
  for each row execute function private.guard_audit_log_change();

-- ═══ 3. Suppression effective du compte d'authentification ═══════════════
-- La demande est CONSERVÉE après suppression du compte (preuve de traitement), sans donnée
-- personnelle : identifiant, dates, auteur du traitement.
alter table public.account_deletion_requests alter column user_id drop not null;
alter table public.account_deletion_requests drop constraint account_deletion_requests_user_id_fkey;
alter table public.account_deletion_requests
  add constraint account_deletion_requests_user_id_fkey
  foreign key (user_id) references auth.users (id) on delete set null;
alter table public.account_deletion_requests
  add column auth_deleted_at timestamptz,
  add column auth_deleted_by uuid references auth.users (id) on delete set null;
comment on column public.account_deletion_requests.auth_deleted_at is
  'Date de suppression effective du compte d''authentification (après anonymisation du profil).';

create function public.admin_delete_auth_account(p_request_id uuid, p_confirmation text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_request public.account_deletion_requests;
  v_user uuid;
  v_email text;
  v_owned uuid[];
begin
  if not private.is_platform_admin() then
    raise exception 'GH_FORBIDDEN' using errcode = '42501';
  end if;
  if p_confirmation is distinct from 'SUPPRIMER' then
    raise exception 'GH_CONFIRMATION_REQUIRED';
  end if;
  select * into v_request from public.account_deletion_requests where id = p_request_id for update;
  if not found then
    raise exception 'GH_NOT_FOUND';
  end if;
  -- Deux temps obligatoires : anonymisation du profil d'abord, suppression ensuite, une seule fois.
  if v_request.status <> 'completed' or v_request.auth_deleted_at is not null or v_request.user_id is null then
    raise exception 'GH_DELETION_INVALID_STATUS';
  end if;
  v_user := v_request.user_id;
  if v_user = (select auth.uid()) or exists (select 1 from public.platform_admins where user_id = v_user) then
    raise exception 'GH_ACCOUNT_PROTECTED';
  end if;
  if exists (select 1 from public.shop_members where user_id = v_user and status = 'active') then
    raise exception 'GH_ACCOUNT_STILL_ACTIVE';
  end if;

  select lower(email) into v_email from auth.users where id = v_user;
  select coalesce(array_agg(shop_id), '{}') into v_owned from public.shop_members where user_id = v_user and is_owner;

  if v_email is not null then
    -- Invitations : celles non acceptées disparaissent ; l'adresse des invitations acceptées est remplacée.
    delete from public.shop_invitations where email = v_email and accepted_at is null;
    update public.shop_invitations
    set email = 'compte-supprime-' || left(id::text, 8) || '@glasshub.invalid'
    where email = v_email;
    -- Journal : les adresses e-mail sont retirées, l'action et sa date restent.
    update public.audit_log
    set details = details - array['email', 'owner_email']
    where lower(details ->> 'email') = v_email or lower(details ->> 'owner_email') = v_email;
  end if;

  -- Suppression du compte : sessions, identités, profil et adhésions supprimés en cascade (toute
  -- session encore ouverte est donc refusée immédiatement) ; l'auteur des mouvements de stock et des
  -- actions tracées devient anonyme, les quantités restent intactes.
  delete from auth.users where id = v_user;

  update public.account_deletion_requests
  set email = null, reason = null, auth_deleted_at = now(), auth_deleted_by = (select auth.uid())
  where id = p_request_id;
  perform private.log_audit(null, 'account.auth_deleted', 'account_deletion_request', p_request_id::text,
    jsonb_build_object('owned_shops', to_jsonb(v_owned)));
end;
$$;

revoke all on function public.admin_delete_auth_account(uuid, text) from public, anon;
grant execute on function public.admin_delete_auth_account(uuid, text) to authenticated;

-- ═══ Documentation du schéma : aucun exemple tiré du fichier fournisseur ══
comment on type public.product_status is
  'active ; cancelled = référence annulée par le fournisseur ; unnumbered = sans numéro AI (case physique à confirmer).';

-- ═══ Droits F5 réappliqués (aucune nouvelle fonction interne exécutable) ═══
revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.is_platform_staff() to authenticated;
grant execute on function private.is_platform_admin() to authenticated;
grant execute on function private.shops_with_permission(text) to authenticated;
grant execute on function private.has_catalog_access() to authenticated;
grant execute on function private.colleague_ids() to authenticated;
grant execute on function private.compact_search_key(text) to authenticated;
