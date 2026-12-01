-- ═════════════════════════════════════════════════════════════════════════
-- GlassHub — Migration 2 : catalogue fournisseur
--   Principe : les données brutes du fichier fournisseur sont conservées
--   telles quelles (catalog_import_rows). Les tables harmonisées (produits,
--   modèles, compatibilités) en dérivent et gardent la trace de la ligne
--   d'origine. Une compatibilité douteuse est marquée « flagged » et n'est
--   JAMAIS validée automatiquement : seule une personne de SNOWOLF peut la
--   passer en « validated » ou « rejected ».
-- ═════════════════════════════════════════════════════════════════════════

create type public.product_status as enum ('active', 'cancelled', 'unnumbered');
comment on type public.product_status is
  'active ; cancelled = référence annulée par le fournisseur ; unnumbered = sans numéro AI (case physique à confirmer).';

create type public.compatibility_status as enum ('supplier', 'flagged', 'validated', 'rejected');
comment on type public.compatibility_status is
  'supplier = fournie par le fournisseur, non relue ; flagged = douteuse, à vérifier ; validated / rejected = décision SNOWOLF.';

-- ─── Imports bruts ───────────────────────────────────────────────────────
create table public.catalog_imports (
  id uuid primary key default gen_random_uuid(),
  file_name text not null,
  file_sha256 text not null unique check (file_sha256 ~ '^[0-9a-f]{64}$'),
  sheet_name text not null,
  sheet_title text,
  row_count integer not null check (row_count >= 0),
  status text not null default 'raw_loaded'
    check (status in ('raw_loaded', 'normalized', 'published', 'superseded')),
  summary jsonb not null default '{}'::jsonb,
  imported_by uuid references auth.users (id) on delete set null,
  imported_at timestamptz not null default now()
);
comment on table public.catalog_imports is 'Fichiers fournisseur importés (empreinte SHA-256 : un même fichier n''est importé qu''une fois).';

create table public.catalog_import_rows (
  import_id uuid not null references public.catalog_imports (id) on delete restrict,
  row_number integer not null check (row_number > 0),
  -- Valeurs exactes des cellules (null si la cellule est vide).
  cell_ref text,
  cell_main_model text,
  cell_model text,
  cell_brand text,
  -- Valeurs après résolution des cellules fusionnées du fichier.
  ref text,
  main_model text,
  model text,
  brand text,
  -- Mise en forme d'origine (couleur de police, surlignage) par colonne.
  styles jsonb not null default '{}'::jsonb,
  primary key (import_id, row_number)
);
comment on table public.catalog_import_rows is 'Copie fidèle, ligne par ligne, du fichier fournisseur. Jamais modifiée.';

create table public.catalog_issues (
  id uuid primary key default gen_random_uuid(),
  import_id uuid not null references public.catalog_imports (id) on delete restrict,
  issue_type text not null check (char_length(issue_type) <= 60),
  severity text not null check (severity in ('blocking', 'warning', 'info')),
  title text not null check (char_length(title) <= 300),
  details text,
  source_rows integer[] not null default '{}',
  product_codes text[] not null default '{}',
  status text not null default 'open' check (status in ('open', 'resolved', 'accepted')),
  resolution_note text,
  resolved_by uuid references auth.users (id) on delete set null,
  resolved_at timestamptz,
  created_at timestamptz not null default now()
);
create index catalog_issues_status_idx on public.catalog_issues (status, severity);
comment on table public.catalog_issues is 'Anomalies détectées dans le fichier fournisseur, à traiter par SNOWOLF.';

-- ─── Catalogue harmonisé ─────────────────────────────────────────────────
create table public.product_lines (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z0-9_-]{2,40}$'),
  name text not null,
  supplier_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger product_lines_updated_at before update on public.product_lines
  for each row execute function private.set_updated_at();

create table public.brands (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(name) between 1 and 60),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  sort_order integer not null default 100,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger brands_updated_at before update on public.brands
  for each row execute function private.set_updated_at();

create table public.brand_aliases (
  supplier_label text primary key,
  brand_id uuid references public.brands (id) on delete restrict,
  needs_review boolean not null default false,
  note text
);
comment on table public.brand_aliases is 'Correspondance libellé de marque fournisseur (ex. « SAM/三星 ») → marque harmonisée.';

create table public.products (
  id uuid primary key default gen_random_uuid(),
  product_line_id uuid not null references public.product_lines (id) on delete restrict,
  code text unique check (code ~ '^AI-[0-9]{2}$'),
  import_key text not null unique,
  supplier_ref_label text not null,
  supplier_main_model text,
  status public.product_status not null default 'active',
  position integer not null,
  unit_price_cents integer check (unit_price_cents >= 0),
  recommended_retail_price_cents integer check (recommended_retail_price_cents >= 0),
  currency char(3) not null default 'EUR',
  notes text,
  source_import_id uuid references public.catalog_imports (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint product_code_required check (status = 'unnumbered' or code is not null)
);
comment on column public.products.unit_price_cents is 'Prix d''achat HT du réparateur auprès de SNOWOLF (centimes). Null = prix non défini.';
comment on column public.products.recommended_retail_price_cents is 'Prix public conseillé TTC (centimes). Null = non défini.';
create trigger products_updated_at before update on public.products
  for each row execute function private.set_updated_at();

create table public.device_models (
  id uuid primary key default gen_random_uuid(),
  brand_id uuid references public.brands (id) on delete restrict,
  supplier_name text not null,
  model_key text not null,
  display_name text not null,
  region_variant text,
  search_text text not null,
  needs_review boolean not null default false,
  review_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on column public.device_models.supplier_name is 'Nom du modèle exactement tel qu''écrit par le fournisseur.';
comment on column public.device_models.search_text is 'Clés de recherche compactes séparées par des espaces (alias générés à l''import).';
create unique index device_models_identity
  on public.device_models (coalesce(brand_id, '00000000-0000-0000-0000-000000000000'::uuid), model_key);
create index device_models_search_trgm
  on public.device_models using gin (search_text extensions.gin_trgm_ops);
create trigger device_models_updated_at before update on public.device_models
  for each row execute function private.set_updated_at();

create table public.compatibilities (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete restrict,
  device_model_id uuid not null references public.device_models (id) on delete restrict,
  status public.compatibility_status not null default 'supplier',
  flag_reasons text[] not null default '{}',
  source_import_id uuid references public.catalog_imports (id) on delete set null,
  source_rows integer[] not null default '{}',
  review_note text,
  reviewed_by uuid references auth.users (id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (product_id, device_model_id),
  constraint flagged_has_reason check (status <> 'flagged' or cardinality(flag_reasons) > 0)
);
create index compatibilities_model_idx on public.compatibilities (device_model_id);
create trigger compatibilities_updated_at before update on public.compatibilities
  for each row execute function private.set_updated_at();

-- Une décision « validated » / « rejected » doit être prise par une personne identifiée.
create function private.guard_compatibility_review()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status in ('validated', 'rejected')
     and (new.status is distinct from old.status) then
    if new.reviewed_by is null then
      raise exception 'GH_REVIEW_REQUIRES_REVIEWER';
    end if;
    new.reviewed_at := coalesce(new.reviewed_at, now());
  end if;
  return new;
end;
$$;
create trigger compatibilities_review_guard before update on public.compatibilities
  for each row execute function private.guard_compatibility_review();

-- ─── Plans de présentoir ─────────────────────────────────────────────────
create table public.display_layouts (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z0-9_-]{2,40}$'),
  name text not null,
  slot_count integer not null check (slot_count between 1 and 500),
  grid_columns integer not null default 4 check (grid_columns between 1 and 20),
  notes text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger display_layouts_updated_at before update on public.display_layouts
  for each row execute function private.set_updated_at();

create table public.display_layout_slots (
  layout_id uuid not null references public.display_layouts (id) on delete cascade,
  slot_number integer not null check (slot_number > 0),
  product_id uuid references public.products (id) on delete restrict,
  label text not null,
  needs_review boolean not null default false,
  note text,
  primary key (layout_id, slot_number)
);
create unique index display_layout_slots_product_unique
  on public.display_layout_slots (layout_id, product_id) where product_id is not null;

-- ─── Sécurité (RLS) ──────────────────────────────────────────────────────
alter table public.catalog_imports enable row level security;
alter table public.catalog_import_rows enable row level security;
alter table public.catalog_issues enable row level security;
alter table public.product_lines enable row level security;
alter table public.brands enable row level security;
alter table public.brand_aliases enable row level security;
alter table public.products enable row level security;
alter table public.device_models enable row level security;
alter table public.compatibilities enable row level security;
alter table public.display_layouts enable row level security;
alter table public.display_layout_slots enable row level security;

revoke all on public.catalog_imports, public.catalog_import_rows, public.catalog_issues,
  public.product_lines, public.brands, public.brand_aliases, public.products,
  public.device_models, public.compatibilities, public.display_layouts,
  public.display_layout_slots from anon, authenticated;

-- Données brutes et anomalies : équipe SNOWOLF uniquement.
grant select on public.catalog_imports, public.catalog_import_rows, public.catalog_issues,
  public.brand_aliases to authenticated;
grant update (status, resolution_note, resolved_by, resolved_at) on public.catalog_issues to authenticated;
create policy catalog_imports_staff on public.catalog_imports for select to authenticated
  using ((select private.is_platform_staff()));
create policy catalog_import_rows_staff on public.catalog_import_rows for select to authenticated
  using ((select private.is_platform_staff()));
create policy catalog_issues_staff on public.catalog_issues for select to authenticated
  using ((select private.is_platform_staff()));
create policy catalog_issues_admin_update on public.catalog_issues for update to authenticated
  using ((select private.is_platform_admin()))
  with check ((select private.is_platform_admin()));
create policy brand_aliases_staff on public.brand_aliases for select to authenticated
  using ((select private.is_platform_staff()));

-- Catalogue harmonisé : lecture pour les membres actifs, écriture pour les admins SNOWOLF.
grant select on public.product_lines, public.brands, public.products, public.device_models,
  public.compatibilities, public.display_layouts, public.display_layout_slots to authenticated;
grant insert, update on public.brands, public.products, public.device_models,
  public.display_layouts, public.display_layout_slots to authenticated;
grant update (status, review_note, reviewed_by, reviewed_at) on public.compatibilities to authenticated;

create policy product_lines_read on public.product_lines for select to authenticated
  using ((select private.has_catalog_access()));
create policy brands_read on public.brands for select to authenticated
  using ((select private.has_catalog_access()));
create policy products_read on public.products for select to authenticated
  using ((select private.has_catalog_access()));
create policy device_models_read on public.device_models for select to authenticated
  using ((select private.has_catalog_access()));
create policy compatibilities_read on public.compatibilities for select to authenticated
  using ((select private.has_catalog_access()));
create policy display_layouts_read on public.display_layouts for select to authenticated
  using ((select private.has_catalog_access()));
create policy display_layout_slots_read on public.display_layout_slots for select to authenticated
  using ((select private.has_catalog_access()));

create policy brands_admin_insert on public.brands for insert to authenticated
  with check ((select private.is_platform_admin()));
create policy brands_admin_update on public.brands for update to authenticated
  using ((select private.is_platform_admin())) with check ((select private.is_platform_admin()));
create policy products_admin_insert on public.products for insert to authenticated
  with check ((select private.is_platform_admin()));
create policy products_admin_update on public.products for update to authenticated
  using ((select private.is_platform_admin())) with check ((select private.is_platform_admin()));
create policy device_models_admin_insert on public.device_models for insert to authenticated
  with check ((select private.is_platform_admin()));
create policy device_models_admin_update on public.device_models for update to authenticated
  using ((select private.is_platform_admin())) with check ((select private.is_platform_admin()));
create policy compatibilities_admin_review on public.compatibilities for update to authenticated
  using ((select private.is_platform_admin()))
  with check ((select private.is_platform_admin()) and reviewed_by = (select auth.uid()));
create policy display_layouts_admin_insert on public.display_layouts for insert to authenticated
  with check ((select private.is_platform_admin()));
create policy display_layouts_admin_update on public.display_layouts for update to authenticated
  using ((select private.is_platform_admin())) with check ((select private.is_platform_admin()));
create policy display_layout_slots_admin_insert on public.display_layout_slots for insert to authenticated
  with check ((select private.is_platform_admin()));
create policy display_layout_slots_admin_update on public.display_layout_slots for update to authenticated
  using ((select private.is_platform_admin())) with check ((select private.is_platform_admin()));
