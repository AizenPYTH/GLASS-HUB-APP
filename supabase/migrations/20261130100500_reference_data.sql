-- ═════════════════════════════════════════════════════════════════════════
-- GlassHub — Migration 6 : données de référence structurelles
--   Gamme de produits et plan du présentoir GlassHub 76.
--   Aucune donnée fournisseur ici : les cases sont reliées aux références AI
--   lors de l'import du catalogue (case n ↔ AI-n, cf. docs/catalogue.md).
-- ═════════════════════════════════════════════════════════════════════════

insert into public.product_lines (code, name)
values ('GLASSHUB-AI', 'Protections d''écran GlassHub (références AI)');

insert into public.display_layouts (code, name, slot_count, grid_columns, notes)
values (
  'GH76-V1',
  'GlassHub 76',
  76,
  4,
  'Disposition de la grille provisoire (4 colonnes) en attendant le plan physique exact du présentoir.'
);

insert into public.display_layout_slots (layout_id, slot_number, label)
select l.id, n, 'Case ' || lpad(n::text, 2, '0')
from public.display_layouts l
cross join generate_series(1, 76) as n
where l.code = 'GH76-V1';
