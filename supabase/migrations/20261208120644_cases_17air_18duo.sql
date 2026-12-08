-- ═════════════════════════════════════════════════════════════════════════
-- Rangée iPhone du présentoir GH76 : les cases « 17AIR » et « 18DUO » sont suivies en stock.
--
-- Jusqu'ici elles n'avaient pas de case au plan (17AIR : référence du catalogue sans numéro AI ;
-- 18DUO : aucune référence dans le fichier fournisseur), donc pas de stock : elles paraissaient
-- vides alors qu'elles sont remplies sur le présentoir livré.
--   - 18DUO : référence ajoutée par SNOWOLF (sans numéro AI, modèles compatibles à renseigner).
--     Aucune donnée fournisseur n'est modifiée : 17AIR garde sa fiche telle qu'importée.
--   - Cases 83 (17AIR) et 84 (18DUO) ajoutées au plan GH76-V1 (hors numérotation AI 1 à 82 du
--     présentoir), puis lignes de stock à 0 créées pour chaque présentoir déjà attribué.
-- Le remplissage (10 vitres par case) se fait ensuite par des mouvements de stock tracés.
-- Idempotente ; sans effet si le plan ou la référence 17AIR n'existent pas (base locale vide).
-- ═════════════════════════════════════════════════════════════════════════

do $$
declare
  v_layout uuid;
  v_air public.products;
  v_duo uuid;
  v_duo_ref constant text := 'PRESENTOIR-18DUO';
begin
  select id into v_layout from public.display_layouts where code = 'GH76-V1';
  if v_layout is null then
    return;
  end if;
  select * into v_air from public.products where import_key = 'SANS-NUMERO-1';
  if v_air.id is null then
    return;
  end if;

  insert into public.products (
    product_line_id, code, import_key, supplier_ref_label, supplier_main_model, status, position, notes
  ) values (
    v_air.product_line_id, null, v_duo_ref, '18DUO', 'IP 18 DUO', 'unnumbered',
    (select max(position) + 1 from public.products),
    'Case « 18DUO » de la rangée iPhone du présentoir GH76 : absente du fichier fournisseur, ajoutée par SNOWOLF. Modèles compatibles à renseigner.'
  )
  on conflict (import_key) do nothing;
  select id into v_duo from public.products where import_key = v_duo_ref;

  insert into public.display_layout_slots (layout_id, slot_number, product_id, label, note)
  values
    (v_layout, 83, v_air.id, '17AIR', 'Rangée iPhone, 16e case : référence du catalogue sans numéro AI.'),
    (v_layout, 84, v_duo, '18DUO', 'Rangée iPhone, 17e case : référence ajoutée par SNOWOLF.')
  on conflict (layout_id, slot_number) do nothing;

  perform private.ensure_stock_rows(d.id)
  from public.displays d
  where d.layout_id = v_layout and d.shop_id is not null;
end;
$$;
