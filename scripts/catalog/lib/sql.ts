import type { CatalogAnalysis, ParsedWorkbook } from './types';

/** Littéral SQL sûr (standard_conforming_strings = on : seules les apostrophes sont doublées). */
export function lit(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) return 'null';
  if (typeof value === 'number') return Number.isFinite(value) ? String(value) : 'null';
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  return `'${value.replace(/\u0000/g, '').replace(/'/g, "''")}'`;
}

const intArray = (values: number[]) => `'{${values.join(',')}}'::integer[]`;
const textArray = (values: string[]) =>
  values.length ? `array[${values.map(lit).join(', ')}]::text[]` : `'{}'::text[]`;
const brandId = (name: string | null) =>
  name === null ? 'null::uuid' : `(select id from public.brands where name = ${lit(name)})`;

function chunk<T>(items: T[], size: number): T[][] {
  const result: T[][] = [];
  for (let i = 0; i < items.length; i += size) result.push(items.slice(i, i + size));
  return result;
}

/**
 * Script SQL d'import, exécuté dans une transaction unique :
 * 1. copie brute du fichier (catalog_import_rows) ;
 * 2. catalogue harmonisé (marques, références, modèles, compatibilités) ;
 * 3. anomalies ; 4. rattachement des cases du plan GlassHub 76.
 * Rejouable avec un nouveau fichier : les décisions « validated » / « rejected » déjà
 * prises par SNOWOLF ne sont jamais écrasées.
 */
export function buildImportSql(workbook: ParsedWorkbook, analysis: CatalogAnalysis, importId: string): string {
  const out: string[] = [];
  const id = lit(importId);
  out.push('-- Généré par scripts/catalog/import-supplier-xlsx.ts — NE PAS VERSIONNER (données fournisseur).');
  out.push('begin;');
  out.push(
    `insert into public.catalog_imports (id, file_name, file_sha256, sheet_name, sheet_title, row_count, status, summary)
values (${id}, ${lit(workbook.fileName)}, ${lit(workbook.sha256)}, ${lit(workbook.sheetName)}, ${lit(workbook.title)}, ${workbook.rows.length}, 'raw_loaded', ${lit(JSON.stringify(analysis.summary))}::jsonb);`,
  );

  for (const rows of chunk(workbook.rows, 300)) {
    out.push(
      `insert into public.catalog_import_rows (import_id, row_number, cell_ref, cell_main_model, cell_model, cell_brand, ref, main_model, model, brand, styles) values\n` +
        rows
          .map(
            (r) =>
              `(${id}, ${r.rowNumber}, ${lit(r.cell.ref)}, ${lit(r.cell.mainModel)}, ${lit(r.cell.model)}, ${lit(r.cell.brand)}, ${lit(r.ref)}, ${lit(r.mainModel)}, ${lit(r.model)}, ${lit(r.brand)}, ${lit(JSON.stringify(r.styles))}::jsonb)`,
          )
          .join(',\n') +
        ';',
    );
  }

  for (const brand of analysis.brands) {
    out.push(
      `insert into public.brands (name, slug, sort_order) values (${lit(brand.name)}, ${lit(brand.slug)}, ${brand.sortOrder}) on conflict (name) do nothing;`,
    );
  }
  for (const alias of analysis.brandAliases) {
    out.push(
      `insert into public.brand_aliases (supplier_label, brand_id, needs_review, note) values (${lit(alias.supplierLabel)}, ${brandId(alias.brandName)}, ${lit(alias.needsReview)}, ${lit(alias.note)})
on conflict (supplier_label) do update set brand_id = excluded.brand_id, needs_review = excluded.needs_review, note = excluded.note;`,
    );
  }

  for (const p of analysis.products) {
    out.push(
      `insert into public.products (product_line_id, code, import_key, supplier_ref_label, supplier_main_model, status, position, source_import_id)
values ((select id from public.product_lines where code = 'GLASSHUB-AI'), ${lit(p.code)}, ${lit(p.importKey)}, ${lit(p.supplierRefLabel)}, ${lit(p.supplierMainModel)}, ${lit(p.status)}, ${p.position}, ${id})
on conflict (import_key) do update set supplier_ref_label = excluded.supplier_ref_label, supplier_main_model = excluded.supplier_main_model,
  status = excluded.status, position = excluded.position, source_import_id = excluded.source_import_id;`,
    );
  }

  for (const models of chunk(analysis.models, 200)) {
    out.push(
      `insert into public.device_models (brand_id, supplier_name, model_key, display_name, region_variant, search_text, needs_review) values\n` +
        models
          .map(
            (m) =>
              `(${brandId(m.brandName)}, ${lit(m.supplierName)}, ${lit(m.modelKey)}, ${lit(m.displayName)}, ${lit(m.regionVariant)}, ${lit(m.searchText)}, ${lit(m.needsReview)})`,
          )
          .join(',\n') +
        `\non conflict (coalesce(brand_id, '00000000-0000-0000-0000-000000000000'::uuid), model_key) do update set search_text = excluded.search_text, region_variant = excluded.region_variant;`,
    );
  }

  for (const c of analysis.compatibilities) {
    out.push(
      `insert into public.compatibilities (product_id, device_model_id, status, flag_reasons, source_import_id, source_rows)
select p.id, dm.id, ${lit(c.status)}, ${textArray(c.flagReasons)}, ${id}, ${intArray(c.rows)}
from public.products p, public.device_models dm
where p.import_key = ${lit(c.productImportKey)} and dm.model_key = ${lit(c.modelKey)} and dm.brand_id is not distinct from ${brandId(c.brandName)}
on conflict (product_id, device_model_id) do update set
  flag_reasons = excluded.flag_reasons, source_import_id = excluded.source_import_id, source_rows = excluded.source_rows,
  status = case when public.compatibilities.status in ('validated', 'rejected') then public.compatibilities.status else excluded.status end;`,
    );
  }

  for (const issue of analysis.issues) {
    out.push(
      `insert into public.catalog_issues (import_id, issue_type, severity, title, details, source_rows, product_codes)
values (${id}, ${lit(issue.type)}, ${lit(issue.severity)}, ${lit(issue.title)}, ${lit(issue.details ?? null)}, ${intArray(issue.rows)}, ${textArray(issue.productCodes)});`,
    );
  }

  for (const slot of analysis.slots) {
    out.push(
      `update public.display_layout_slots s set product_id = ${
        slot.productImportKey ? `(select id from public.products where import_key = ${lit(slot.productImportKey)})` : 'null'
      }, needs_review = ${lit(slot.needsReview)}, note = ${lit(slot.note)}
from public.display_layouts l where l.code = 'GH76-V1' and s.layout_id = l.id and s.slot_number = ${slot.slotNumber};`,
    );
  }

  out.push(IPHONE_ROW_EXTRA_SLOTS);
  out.push(`select private.ensure_stock_rows(d.id) from public.displays d where d.shop_id is not null;`);
  out.push(`update public.catalog_imports set status = 'normalized' where id = ${id};`);
  out.push('commit;');
  return out.join('\n\n') + '\n';
}

/**
 * Cases « 17AIR » et « 18DUO » de la rangée iPhone (cases 83 et 84 du plan) : même bloc que la
 * migration 20261208120644_cases_17air_18duo.sql, rejoué après l'import (base locale remise à zéro).
 */
const IPHONE_ROW_EXTRA_SLOTS = `do $$
declare
  v_layout uuid;
  v_air public.products;
  v_duo uuid;
  v_duo_ref constant text := 'PRESENTOIR-18DUO';
begin
  select id into v_layout from public.display_layouts where code = 'GH76-V1';
  select * into v_air from public.products where import_key = 'SANS-NUMERO-1';
  if v_layout is null or v_air.id is null then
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
end;
$$;`;
